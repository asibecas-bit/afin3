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
