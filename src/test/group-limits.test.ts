// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

const db = new PGlite();
const alice = "00000000-0000-0000-0000-000000000101";
const bob = "00000000-0000-0000-0000-000000000102";
const carol = "00000000-0000-0000-0000-000000000103";
let topics: string[];

beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb DEFAULT '{}');
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;`);
  for (const name of [
    "20261026184410_independent_afin_backend.sql",
    "20261026184544_tune_independent_access_policies.sql",
    "20261026222637_enforce_group_plan_limits.sql",
    "20261026223114_guard_reaction_quota_ownership.sql",
    "20261027161701_increase_free_and_pro_group_limits.sql",
    "20261027165800_add_private_location_preferences.sql",
    "20261027170801_create_custom_groups.sql",
  ]) {
    const sql = readFileSync(
      new URL(`../../supabase/migrations/${name}`, import.meta.url),
      "utf8",
    ).replace("ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;", "");
    await db.exec(sql);
  }
  topics = (
    await db.query<{ id: string }>("select id from public.interests order by slug limit 7")
  ).rows.map((r) => r.id);
}, 30_000);

beforeEach(async () => {
  await db.exec(`BEGIN; INSERT INTO auth.users(id,email) VALUES
    ('${alice}','qa-alice@example.invalid'),('${bob}','qa-bob@example.invalid'),('${carol}','qa-carol@example.invalid');`);
});
afterEach(async () => {
  await db.exec("ROLLBACK");
});
afterAll(async () => {
  await db.close();
});

async function like(index: number, user = alice) {
  await db.exec(`SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${user}',true);
    INSERT INTO public.user_interests(user_id,interest_id,reaction) VALUES('${user}','${topics[index]}','like')
    ON CONFLICT(user_id,interest_id) DO UPDATE SET reaction=excluded.reaction; RESET ROLE;`);
}
async function plan(value: string, status = "active") {
  await db.query("update public.account_subscriptions set plan=$1,status=$2 where user_id=$3", [
    value,
    status,
    alice,
  ]);
}
async function blocked(index: number, message = "AFIN_GROUP_LIMIT") {
  await db.exec("SAVEPOINT denied");
  let error: unknown;
  try {
    await like(index);
  } catch (e) {
    error = e;
  }
  await db.exec("ROLLBACK TO denied; RELEASE denied");
  expect(error).toBeInstanceOf(Error);
  expect((error as Error).message).toContain(message);
}

describe("database-enforced group quotas", () => {
  it("rejects a spoofed owner before quota information can leak", async () => {
    await like(0, bob);
    await db.exec("SAVEPOINT spoof");
    await expect(
      db.exec(`SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${alice}',true);
      INSERT INTO public.user_interests(user_id,interest_id,reaction) VALUES('${bob}','${topics[1]}','like')`),
    ).rejects.toThrow("Reaction owner mismatch");
    await db.exec("ROLLBACK TO spoof; RELEASE spoof");
  });

  it("reserves three free slots, accepts idempotent upserts, and releases it on pass", async () => {
    await like(0);
    await like(0);
    await like(1);
    await like(2);
    await blocked(3);
    await db.query(
      "update public.user_interests set reaction='pass' where user_id=$1 and interest_id=$2",
      [alice, topics[0]],
    );
    await like(3);
    expect(
      (
        await db.query(
          "select count(*)::int as n from public.user_interests where user_id=$1 and reaction='like'",
          [alice],
        )
      ).rows,
    ).toEqual([{ n: 3 }]);
  });
  it("allows five Pro groups and rejects the sixth", async () => {
    await plan("pro");
    await like(0);
    await like(1);
    await like(2);
    await like(3);
    await like(4);
    await blocked(5);
  });
  it("allows Premium to exceed the Pro cap but inactive paid plans fall back to free", async () => {
    await plan("premium");
    for (let i = 0; i < 7; i++) await like(i);
    await plan("premium", "past_due");
    await like(0);
    await db.exec(`delete from public.user_interests where user_id='${alice}'`);
    await like(0);
    await like(1);
    await like(2);
    await blocked(3);
  });
  it("forms groups at three people without consuming extra slots or drifting membership", async () => {
    await like(0, alice);
    await like(0, bob);
    await like(0, carol);
    expect((await db.query("select count(*)::int as n from public.group_members")).rows).toEqual([
      { n: 3 },
    ]);
    await like(1);
    await like(2);
    await blocked(3);
    expect((await db.query("select count(*)::int as n from public.group_members")).rows).toEqual([
      { n: 3 },
    ]);
    await db.query("update public.user_interests set reaction='pass' where user_id=$1", [alice]);
    expect((await db.query("select count(*)::int as n from public.group_members")).rows).toEqual([
      { n: 2 },
    ]);
    await like(1);
  });
  it("preserves existing groups after downgrade and blocks moving a reaction to bypass membership", async () => {
    await plan("pro");
    await like(0);
    await like(1);
    await like(2);
    await like(3);
    await like(4);
    await plan("free");
    await like(0);
    await blocked(5);
    expect(
      (await db.query("select count(*)::int as n from public.user_interests where reaction='like'"))
        .rows,
    ).toEqual([{ n: 5 }]);
    await db.exec("SAVEPOINT immutable");
    await expect(
      db.query(
        "update public.user_interests set interest_id=$1 where user_id=$2 and interest_id=$3",
        [topics[4], alice, topics[0]],
      ),
    ).rejects.toThrow("AFIN_IMMUTABLE_REACTION_KEY");
    await db.exec("ROLLBACK TO immutable; RELEASE immutable");
  });
});

async function createCustom(index: number, user = alice) {
  await db.exec(
    `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${user}',true);`,
  );
  return (
    await db.query<{ id: string }>(
      "select public.create_custom_group($1,$2,$3,$4,$5,$6,$7,$8) as id",
      [
        `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
        "Fotografía al atardecer",
        "Paseos para hacer fotos y compartir técnicas.",
        "Fotografía",
        "local",
        "ES",
        "Barcelona",
        "Castelldefels",
      ],
    )
  ).rows[0]!.id;
}
describe("custom group creation", () => {
  it("creates an arbitrary topic and opens the chat immediately through the reaction trigger", async () => {
    const id = await createCustom(1);
    expect((await db.query("select group_id,user_id from public.group_members")).rows).toEqual([
      { group_id: id, user_id: alice },
    ]);
    expect(
      (await db.query("select name,meeting_mode,city from public.groups where id=$1", [id])).rows,
    ).toEqual([{ name: "Fotografía al atardecer", meeting_mode: "local", city: "Castelldefels" }]);
    await db.query("insert into public.messages(group_id,user_id,content) values($1,$2,$3)", [
      id,
      alice,
      "¡Hola!",
    ]);
    expect((await db.query("select content from public.messages")).rows).toEqual([
      { content: "¡Hola!" },
    ]);
  });
  it("shares the quota with existing interests and rolls back failed creation without orphan catalog records", async () => {
    await like(0);
    await like(1);
    await createCustom(2);
    const before = (await db.query("select count(*)::int as n from public.interests")).rows;
    await db.exec("SAVEPOINT denied_custom");
    await expect(createCustom(3)).rejects.toThrow("AFIN_GROUP_LIMIT");
    await db.exec("ROLLBACK TO denied_custom; RELEASE denied_custom");
    expect((await db.query("select count(*)::int as n from public.interests")).rows).toEqual(
      before,
    );
    expect((await db.query("select count(*)::int as n from public.groups")).rows).toEqual([
      { n: 1 },
    ]);
  });
  it("retries idempotently and rejects another user's reuse of the request ID", async () => {
    const id = await createCustom(4);
    expect(await createCustom(4)).toBe(id);
    expect((await db.query("select count(*)::int as n from public.groups")).rows).toEqual([
      { n: 1 },
    ]);
    await db.exec("SAVEPOINT request_owner");
    await expect(createCustom(4, bob)).rejects.toThrow("AFIN_INVALID_REQUEST");
    await db.exec("ROLLBACK TO request_owner; RELEASE request_owner");
  });
  it("lets other people join and leave a custom group through the normal reaction flow", async () => {
    const id = await createCustom(5);
    const interest = (
      await db.query<{ interest_id: string }>("select interest_id from public.groups where id=$1", [
        id,
      ])
    ).rows[0]!.interest_id;
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${bob}',true)`);
    await db.query(
      "insert into public.user_interests(user_id,interest_id,reaction) values($1,$2,'like')",
      [bob, interest],
    );
    expect(
      (
        await db.query("select count(*)::int as n from public.group_members where group_id=$1", [
          id,
        ])
      ).rows,
    ).toEqual([{ n: 2 }]);
    await db.query(
      "update public.user_interests set reaction='pass' where user_id=$1 and interest_id=$2",
      [bob, interest],
    );
    expect(
      (await db.query("select user_id from public.group_members where group_id=$1", [id])).rows,
    ).toEqual([]);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${alice}',true)`);
    expect(
      (await db.query("select user_id from public.group_members where group_id=$1", [id])).rows,
    ).toEqual([{ user_id: alice }]);
  });
  it("blocks anonymous creation, unauthenticated identity, and direct catalog writes", async () => {
    await db.exec(
      "SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','',true); SAVEPOINT no_identity",
    );
    await expect(
      db.query(
        "select public.create_custom_group($1,'Valid name','Long enough description','Topic','online',null,null,null)",
        ["00000000-0000-4000-8000-000000000006"],
      ),
    ).rejects.toThrow("AFIN_AUTH_REQUIRED");
    await db.exec("ROLLBACK TO no_identity; RELEASE no_identity; SAVEPOINT direct_write");
    await expect(
      db.exec(
        "insert into public.interests(slug,name,emoji,category,description) values('spoof','Spoof','💬','Topic','Description')",
      ),
    ).rejects.toThrow();
    await db.exec(
      "ROLLBACK TO direct_write; RELEASE direct_write; RESET ROLE; SET LOCAL ROLE anon; SAVEPOINT anon_write",
    );
    await expect(
      db.exec(
        "select public.create_custom_group(gen_random_uuid(),'Valid name','Long enough description','Topic','online',null,null,null)",
      ),
    ).rejects.toThrow();
    await db.exec("ROLLBACK TO anon_write; RELEASE anon_write");
  });
  it("rejects invalid fields before creating catalog records", async () => {
    await db.exec(
      `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${alice}',true); SAVEPOINT invalid_group`,
    );
    await expect(
      db.exec(
        "select public.create_custom_group(gen_random_uuid(),'  ','Long enough description','Topic','online',null,null,null)",
      ),
    ).rejects.toThrow("AFIN_INVALID_GROUP");
    await db.exec("ROLLBACK TO invalid_group; RELEASE invalid_group");
    expect((await db.query("select count(*)::int as n from public.groups")).rows).toEqual([
      { n: 0 },
    ]);
  });
});
