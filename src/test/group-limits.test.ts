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
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, email_confirmed_at timestamptz, created_at timestamptz default now(), raw_user_meta_data jsonb DEFAULT '{}');
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;`);
  await db.exec(`CREATE SCHEMA storage;
    CREATE TABLE storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    CREATE TABLE storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    GRANT USAGE ON SCHEMA storage TO authenticated,anon;
    GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO authenticated,anon;
    CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$ SELECT (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;`);
  for (const name of [
    "20261026184410_independent_afin_backend.sql",
    "20261026184544_tune_independent_access_policies.sql",
    "20261026222637_enforce_group_plan_limits.sql",
    "20261026223114_guard_reaction_quota_ownership.sql",
    "20261027161701_increase_free_and_pro_group_limits.sql",
    "20261027165800_add_private_location_preferences.sql",
    "20261027170801_create_custom_groups.sql",
    "20261027172548_delete_owned_custom_groups.sql",
    "20261027174930_group_notifications_and_activities.sql",
    "20261027181931_notify_new_group_catalog.sql",
    "20261027183425_blocking_reporting_and_moderation.sql",
    "20261027221452_brief_profile.sql",
    "20261027223041_group_polls.sql",
    "20261028001944_show_group_creator.sql",
    "20261028002426_admin_group_deletion.sql",
    "20261028002943_creator_attribution_in_catalog.sql",
    "20261028005332_account_deletion_cleanup.sql",
    "20261028074840_delete_own_notifications.sql",
    "20261028115001_enable_free_launch_plans.sql",
    "20261029132029_public_landing_groups.sql",
    "20261029133117_profile_photos.sql",
    "20261029161643_private_groups_admin_and_icons.sql",
    "20261029173039_deactivate_empty_groups.sql",
    "20261029175540_admin_group_states.sql",
    "20261029180123_admin_group_participant_names.sql",
    "20261029180720_admin_user_signup_counts.sql",
  ]) {
    const sql = readFileSync(
      new URL(`../../supabase/migrations/${name}`, import.meta.url),
      "utf8",
    ).replace(
      /ALTER PUBLICATION supabase_realtime ADD TABLE public\.(messages|notifications);/g,
      "",
    );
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

describe("creator-only custom group deletion", () => {
  it("removes the group, chat, topic and all reactions, freeing members' slots", async () => {
    const id = await createCustom(11);
    const interest = (
      await db.query<{ interest_id: string }>("select interest_id from public.groups where id=$1", [
        id,
      ])
    ).rows[0]!.interest_id;
    await db.query("insert into public.messages(group_id,user_id,content) values($1,$2,'Hola')", [
      id,
      alice,
    ]);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${bob}',true)`);
    await db.query(
      "insert into public.user_interests(user_id,interest_id,reaction) values($1,$2,'like')",
      [bob, interest],
    );
    expect(
      (await db.query("select public.can_delete_custom_group($1) as allowed", [id])).rows,
    ).toEqual([{ allowed: false }]);
    await db.exec("SAVEPOINT wrong_owner");
    await expect(
      db.query("select public.delete_custom_group($1,$2)", [id, "Fotografía al atardecer"]),
    ).rejects.toThrow("AFIN_GROUP_DELETE_FORBIDDEN");
    await db.exec(
      `ROLLBACK TO wrong_owner; RELEASE wrong_owner; SELECT set_config('request.jwt.claim.sub','${alice}',true)`,
    );
    expect(
      (await db.query("select public.can_delete_custom_group($1) as allowed", [id])).rows,
    ).toEqual([{ allowed: true }]);
    await db.query("select public.delete_custom_group($1,$2)", [id, "Fotografía al atardecer"]);
    await db.exec("RESET ROLE");
    for (const table of ["groups", "group_members", "messages", "user_interests"]) {
      expect((await db.query(`select count(*)::int as n from public.${table}`)).rows).toEqual([
        { n: 0 },
      ]);
    }
    expect(
      (await db.query("select id from public.interests where id=$1", [interest])).rows,
    ).toEqual([]);
    expect(
      (
        await db.query("select group_id from private.group_creation_requests where request_id=$1", [
          id,
        ])
      ).rows,
    ).toEqual([{ group_id: null }]);
  });
  it("requires the matching name on the server and allows a creator who already left to delete", async () => {
    const id = await createCustom(12);
    await db.exec("SAVEPOINT confirmation");
    await expect(
      db.query("select public.delete_custom_group($1,'wrong name')", [id]),
    ).rejects.toThrow("AFIN_GROUP_CONFIRMATION");
    await db.exec("ROLLBACK TO confirmation; RELEASE confirmation");
    await db.query("update public.user_interests set reaction='pass' where user_id=$1", [alice]);
    expect(
      (await db.query("select public.can_delete_custom_group($1) as allowed", [id])).rows,
    ).toEqual([{ allowed: true }]);
    await db.query("select public.delete_custom_group($1,$2)", [id, "Fotografía al atardecer"]);
    expect((await db.query("select id from public.groups where id=$1", [id])).rows).toEqual([]);
  });
  it("does not resurrect a deleted group when a creation request is replayed", async () => {
    const id = await createCustom(13);
    await db.query("select public.delete_custom_group($1,$2)", [id, "Fotografía al atardecer"]);
    await db.exec("SAVEPOINT resurrection");
    await expect(createCustom(13)).rejects.toThrow("AFIN_GROUP_ALREADY_DELETED");
    await db.exec("ROLLBACK TO resurrection; RELEASE resurrection");
    expect((await db.query("select count(*)::int as n from public.groups")).rows).toEqual([
      { n: 0 },
    ]);
    await createCustom(14);
  });
  it("cannot delete automatic catalog groups", async () => {
    await like(0, alice);
    await like(0, bob);
    await like(0, carol);
    const id = (await db.query<{ id: string }>("select id from public.groups")).rows[0]!.id;
    expect(
      (await db.query("select public.can_delete_custom_group($1) as allowed", [id])).rows,
    ).toEqual([{ allowed: false }]);
    await db.exec("SAVEPOINT automatic");
    await expect(
      db.query("select public.delete_custom_group($1,'Senderismo')", [id]),
    ).rejects.toThrow("AFIN_GROUP_DELETE_FORBIDDEN");
    await db.exec("ROLLBACK TO automatic; RELEASE automatic");
  });
  it("denies anonymous deletion and callers with no user identity", async () => {
    const id = await createCustom(15);
    await db.exec("SELECT set_config('request.jwt.claim.sub','',true); SAVEPOINT missing_auth");
    await expect(
      db.query("select public.delete_custom_group($1,$2)", [id, "Fotografía al atardecer"]),
    ).rejects.toThrow("AFIN_AUTH_REQUIRED");
    await db.exec(
      "ROLLBACK TO missing_auth; RELEASE missing_auth; RESET ROLE; SET LOCAL ROLE anon; SAVEPOINT anon_delete",
    );
    await expect(
      db.query("select public.delete_custom_group($1,$2)", [id, "Fotografía al atardecer"]),
    ).rejects.toThrow();
    await db.exec("ROLLBACK TO anon_delete; RELEASE anon_delete");
  });
});

describe("shared-group membership privacy", () => {
  it("exposes co-members only in viewer-owned memberships and hides their unrelated groups", async () => {
    const first = await createCustom(21, alice);
    const second = await createCustom(22, alice);
    const hidden = await createCustom(23, bob);
    await createCustom(24, carol);
    for (const id of [first, second]) {
      const topic = (
        await db.query<{ interest_id: string }>(
          "select interest_id from public.groups where id=$1",
          [id],
        )
      ).rows[0]!.interest_id;
      await db.exec(`SELECT set_config('request.jwt.claim.sub','${bob}',true)`);
      await db.query(
        "insert into public.user_interests(user_id,interest_id,reaction) values($1,$2,'like')",
        [bob, topic],
      );
    }
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${alice}',true)`);
    const memberships = (
      await db.query<{ group_id: string; user_id: string }>(
        "select group_id,user_id from public.group_members",
      )
    ).rows;
    expect(memberships.filter((m) => m.user_id === alice)).toHaveLength(2);
    expect(memberships.filter((m) => m.user_id === bob)).toHaveLength(2);
    expect(memberships.some((m) => m.group_id === hidden || m.user_id === carol)).toBe(false);
    expect(
      (await db.query<{ id: string }>("select id from public.profiles")).rows
        .map((p) => p.id)
        .sort(),
    ).toEqual([alice, bob]);
  });
});

describe("private persisted notifications", () => {
  it("notifies every member when a catalog group is formed without duplicating the system welcome", async () => {
    await like(0, alice);
    await like(0, bob);
    await like(0, carol);
    await db.exec("RESET ROLE");
    expect(
      (await db.query("select kind,count(*)::int as n from public.notifications group by kind"))
        .rows,
    ).toEqual([{ kind: "group_ready", n: 3 }]);
  });
  it("notifies other members about messages and activities, never the author or outsiders", async () => {
    const id = await createCustom(31, alice);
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
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${alice}',true)`);
    await db.query(
      "insert into public.messages(group_id,user_id,content) values($1,$2,'Un mensaje nuevo')",
      [id, alice],
    );
    await db.query(
      "insert into public.activities(group_id,created_by,title,starts_at,place) values($1,$2,'Paseo fotográfico',now()+interval '1 day','Plaza mayor')",
      [id, alice],
    );
    await db.exec("RESET ROLE");
    expect(
      (
        await db.query(
          "select kind,recipient_id from public.notifications where kind in ('message','activity') order by kind",
        )
      ).rows,
    ).toEqual([
      { kind: "activity", recipient_id: bob },
      { kind: "message", recipient_id: bob },
    ]);
    await db.exec(
      `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${bob}',true)`,
    );
    expect((await db.query("select count(*)::int as n from public.notifications")).rows).toEqual([
      { n: 3 },
    ]);
    await db.query("update public.notifications set read_at=now()");
    expect(
      (await db.query("select count(*)::int as n from public.notifications where read_at is null"))
        .rows,
    ).toEqual([{ n: 0 }]);
    await db.query(
      "update public.user_interests set reaction='pass' where user_id=$1 and interest_id=$2",
      [bob, interest],
    );
    expect((await db.query("select count(*)::int as n from public.notifications")).rows).toEqual([
      { n: 0 },
    ]);
    expect((await db.query("select id from public.activities")).rows).toEqual([]);
  });
  it("prevents forged notifications, modification of event identity and cross-user read markers", async () => {
    await createCustom(32, alice);
    await createCustom(33, bob);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${alice}',true); SAVEPOINT forge`);
    await expect(
      db.exec(
        `insert into public.notifications(recipient_id,group_id,kind,event_id) values('${bob}',gen_random_uuid(),'message',gen_random_uuid())`,
      ),
    ).rejects.toThrow();
    await db.exec("ROLLBACK TO forge; RELEASE forge; SAVEPOINT rewrite");
    await expect(db.exec("update public.notifications set kind='activity'")).rejects.toThrow();
    await db.exec("ROLLBACK TO rewrite; RELEASE rewrite");
    const result = await db.query(
      "update public.notifications set read_at=now() where recipient_id=$1 returning id",
      [bob],
    );
    expect(result.rows).toHaveLength(0);
  });
  it("allows only members to propose future activities and hides them from outsiders", async () => {
    const id = await createCustom(34, alice);
    await db.exec("SAVEPOINT past");
    await expect(
      db.query(
        "insert into public.activities(group_id,created_by,title,starts_at,place) values($1,$2,'Pasado',now()-interval '1 day','Plaza')",
        [id, alice],
      ),
    ).rejects.toThrow("AFIN_ACTIVITY_PAST");
    await db.exec("ROLLBACK TO past; RELEASE past");
    await db.query(
      "insert into public.activities(group_id,created_by,title,starts_at,place) values($1,$2,'Futuro',now()+interval '1 day','Plaza')",
      [id, alice],
    );
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${carol}',true); SAVEPOINT outsider`);
    await expect(
      db.query(
        "insert into public.activities(group_id,created_by,title,starts_at,place) values($1,$2,'Falso',now()+interval '1 day','Plaza')",
        [id, carol],
      ),
    ).rejects.toThrow();
    await db.exec("ROLLBACK TO outsider; RELEASE outsider");
    expect((await db.query("select id from public.activities")).rows).toEqual([]);
    expect((await db.query("select kind from public.notifications")).rows).toEqual([
      { kind: "group_created" },
    ]);
  });
  it("cascades activities and notices when their creator deletes the group", async () => {
    const id = await createCustom(35, alice);
    await db.query(
      "insert into public.activities(group_id,created_by,title,starts_at,place) values($1,$2,'Encuentro',now()+interval '1 day','Plaza')",
      [id, alice],
    );
    await db.query("select public.delete_custom_group($1,$2)", [id, "Fotografía al atardecer"]);
    await db.exec("RESET ROLE");
    expect((await db.query("select count(*)::int as n from public.activities")).rows).toEqual([
      { n: 0 },
    ]);
    expect((await db.query("select count(*)::int as n from public.notifications")).rows).toEqual([
      { n: 0 },
    ]);
  });
});

describe("new-group catalog notifications", () => {
  it("notifies non-members without joining them, and replaces the notice when they join", async () => {
    const id = await createCustom(41, alice);
    const interest = (
      await db.query<{ interest_id: string }>("select interest_id from public.groups where id=$1", [
        id,
      ])
    ).rows[0]!.interest_id;
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${bob}',true)`);
    expect((await db.query("select kind,group_id from public.notifications")).rows).toEqual([
      { kind: "group_created", group_id: id },
    ]);
    expect((await db.query("select group_id from public.group_members")).rows).toEqual([]);
    await db.exec("update public.notifications set read_at=now()");
    expect(
      (await db.query("select count(*)::int as n from public.notifications where read_at is null"))
        .rows,
    ).toEqual([{ n: 0 }]);
    await db.query(
      "insert into public.user_interests(user_id,interest_id,reaction) values($1,$2,'like')",
      [bob, interest],
    );
    expect((await db.query("select kind,read_at from public.notifications")).rows).toEqual([
      { kind: "group_ready", read_at: null },
    ]);
  });
  it("announces automatic formation to outsiders while initial members receive only one group notice", async () => {
    await db.exec(
      "insert into auth.users(id,email) values('00000000-0000-0000-0000-000000000104','qa-dave@example.invalid')",
    );
    await like(0, alice);
    await like(0, bob);
    await like(0, carol);
    await db.exec("RESET ROLE");
    expect(
      (
        await db.query(
          "select kind,count(*)::int as n from public.notifications group by kind order by kind",
        )
      ).rows,
    ).toEqual([
      { kind: "group_created", n: 1 },
      { kind: "group_ready", n: 3 },
    ]);
  });
});

async function safetyGroup(index: number) {
  const id = await createCustom(index, alice);
  const interest = (
    await db.query<{ interest_id: string }>("select interest_id from public.groups where id=$1", [
      id,
    ])
  ).rows[0]!.interest_id;
  for (const user of [bob, carol]) {
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${user}',true)`);
    await db.query(
      "insert into public.user_interests(user_id,interest_id,reaction) values($1,$2,'like')",
      [user, interest],
    );
  }
  await db.exec(`SELECT set_config('request.jwt.claim.sub','${bob}',true)`);
  const message = (
    await db.query<{ id: string }>(
      "insert into public.messages(group_id,user_id,content) values($1,$2,'Contenido de prueba') returning id",
      [id, bob],
    )
  ).rows[0]!.id;
  return { id, interest, message };
}
describe("blocking and moderation security", () => {
  it("hides blocked messages and activities, suppresses notices and keeps the block list private", async () => {
    const { id, message } = await safetyGroup(51);
    await db.query(
      "insert into public.activities(group_id,created_by,title,starts_at,place) values($1,$2,'Actividad',now()+interval '1 day','Plaza')",
      [id, bob],
    );
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${carol}',true)`);
    await db.query("select public.set_user_block($1,true)", [bob]);
    expect((await db.query("select id from public.messages where id=$1", [message])).rows).toEqual(
      [],
    );
    expect((await db.query("select id from public.activities")).rows).toEqual([]);
    expect(
      (await db.query("select id from public.notifications where kind in ('message','activity')"))
        .rows,
    ).toEqual([]);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${bob}',true)`);
    expect((await db.query("select * from public.user_blocks")).rows).toEqual([]);
    await db.query(
      "insert into public.messages(group_id,user_id,content) values($1,$2,'Otro mensaje')",
      [id, bob],
    );
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${carol}',true)`);
    expect(
      (await db.query("select id from public.notifications where kind='message'")).rows,
    ).toEqual([]);
    await db.query("select public.set_user_block($1,false)", [bob]);
    expect(
      (await db.query("select id from public.messages where id=$1", [message])).rows,
    ).toHaveLength(1);
  });
  it("requires shared membership to block and rejects self-blocks", async () => {
    await db.exec(
      `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${alice}',true); SAVEPOINT badblock`,
    );
    await expect(db.query("select public.set_user_block($1,true)", [bob])).rejects.toThrow(
      "AFIN_NOT_SHARED_MEMBER",
    );
    await db.exec("ROLLBACK TO badblock; RELEASE badblock; SAVEPOINT selfblock");
    await expect(db.query("select public.set_user_block($1,true)", [alice])).rejects.toThrow(
      "AFIN_INVALID_BLOCK",
    );
    await db.exec("ROLLBACK TO selfblock; RELEASE selfblock");
  });
  it("deduplicates open reports, validates message authors and hides reporter identity from group moderators", async () => {
    const { id, message } = await safetyGroup(52);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${carol}',true)`);
    const args = [id, bob, message, "harassment", "Detalle de prueba"];
    const report = (
      await db.query<{ id: string }>("select public.report_user($1,$2,$3,$4,$5) as id", args)
    ).rows[0]!.id;
    expect(
      (await db.query<{ id: string }>("select public.report_user($1,$2,$3,$4,$5) as id", args))
        .rows[0]!.id,
    ).toBe(report);
    await db.exec("SAVEPOINT wrongtarget");
    await expect(
      db.query("select public.report_user($1,$2,$3,$4,$5)", [id, alice, message, "spam", ""]),
    ).rejects.toThrow("AFIN_REPORT_TARGET_MISMATCH");
    await db.exec(
      `ROLLBACK TO wrongtarget; RELEASE wrongtarget; SELECT set_config('request.jwt.claim.sub','${bob}',true)`,
    );
    expect((await db.query("select * from public.moderation_reports('all',0)")).rows).toEqual([]);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${alice}',true)`);
    const rows = (await db.query("select * from public.moderation_reports('open',0)")).rows;
    expect(rows).toHaveLength(1);
    expect(rows[0]).not.toHaveProperty("reporter_id");
    expect(rows[0]).toHaveProperty("message_snapshot", "Contenido de prueba");
  });
  it("allows only authorized moderators to redact messages and records the action", async () => {
    const { id, message } = await safetyGroup(53);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${carol}',true)`);
    const report = (
      await db.query<{ id: string }>("select public.report_user($1,$2,$3,'spam','') as id", [
        id,
        bob,
        message,
      ])
    ).rows[0]!.id;
    await db.exec(
      `SELECT set_config('request.jwt.claim.sub','${bob}',true); SAVEPOINT unauthorized`,
    );
    await expect(
      db.query("select public.review_safety_report($1,'remove_message','')", [report]),
    ).rejects.toThrow("AFIN_MODERATION_FORBIDDEN");
    await db.exec(
      `ROLLBACK TO unauthorized; RELEASE unauthorized; SELECT set_config('request.jwt.claim.sub','${alice}',true)`,
    );
    await db.query("select public.review_safety_report($1,'remove_message','Revisado')", [report]);
    expect(
      (await db.query("select content from public.messages where id=$1", [message])).rows,
    ).toEqual([{ content: "Mensaje retirado por moderación" }]);
    await db.exec("RESET ROLE");
    expect(
      (
        await db.query(
          "select count(*)::int as n from private.moderation_actions where report_id=$1",
          [report],
        )
      ).rows,
    ).toEqual([{ n: 1 }]);
    expect(
      (
        await db.query("select message_snapshot,status from private.safety_reports where id=$1", [
          report,
        ])
      ).rows,
    ).toEqual([{ message_snapshot: "Contenido de prueba", status: "actioned" }]);
  });
  it("bans a member through the reaction workflow and prevents rejoining without consuming a slot", async () => {
    const { id, interest } = await safetyGroup(54);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${carol}',true)`);
    const report = (
      await db.query<{ id: string }>(
        "select public.report_user($1,$2,null,'harassment','') as id",
        [id, bob],
      )
    ).rows[0]!.id;
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${alice}',true)`);
    await db.query("select public.review_safety_report($1,'ban_member','Revisado')", [report]);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${bob}',true)`);
    expect(
      (await db.query("select group_id from public.group_members where group_id=$1", [id])).rows,
    ).toEqual([]);
    expect(
      (
        await db.query("select reaction from public.user_interests where interest_id=$1", [
          interest,
        ])
      ).rows,
    ).toEqual([{ reaction: "pass" }]);
    await db.exec("SAVEPOINT banned");
    await expect(
      db.query("update public.user_interests set reaction='like' where interest_id=$1", [interest]),
    ).rejects.toThrow("AFIN_GROUP_BANNED");
    await db.exec("ROLLBACK TO banned; RELEASE banned");
    await db.exec(
      `SELECT set_config('request.jwt.claim.sub','${carol}',true); SAVEPOINT unauthorized_lift`,
    );
    await expect(db.query("select public.lift_group_ban($1,$2)", [id, bob])).rejects.toThrow(
      "AFIN_MODERATION_FORBIDDEN",
    );
    await db.exec(
      `ROLLBACK TO unauthorized_lift; RELEASE unauthorized_lift; SELECT set_config('request.jwt.claim.sub','${alice}',true)`,
    );
    expect((await db.query("select * from public.moderation_bans(0)")).rows).toHaveLength(1);
    await db.query("select public.lift_group_ban($1,$2)", [id, bob]);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${bob}',true)`);
    await db.query("update public.user_interests set reaction='like' where interest_id=$1", [
      interest,
    ]);
    expect(
      (
        await db.query(
          "select group_id from public.group_members where group_id=$1 and user_id=$2",
          [id, bob],
        )
      ).rows,
    ).toHaveLength(1);
  });
  it("routes reports against group creators to platform moderators and prevents user-controlled role grants", async () => {
    const { id } = await safetyGroup(55);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${carol}',true)`);
    await db.query("select public.report_user($1,$2,null,'unsafe','')", [id, alice]);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${alice}',true)`);
    expect((await db.query("select * from public.moderation_reports('open',0)")).rows).toEqual([]);
    await db.exec("SAVEPOINT promote");
    await expect(
      db.query("insert into private.app_moderators(user_id) values($1)", [carol]),
    ).rejects.toThrow();
    await db.exec(
      `ROLLBACK TO promote; RELEASE promote; RESET ROLE; INSERT INTO private.app_moderators(user_id) VALUES('${bob}'); SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${bob}',true)`,
    );
    expect((await db.query("select * from public.moderation_reports('open',0)")).rows).toHaveLength(
      1,
    );
  });
});

describe("brief profile privacy", () => {
  it("keeps introductions owner-editable and readable only by co-members", async () => {
    await db.exec(
      `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${alice}',true)`,
    );
    await db.query(
      "update public.profiles set looking_for=ARRAY['Hacer planes'],interest_tags=ARRAY['Fotografía'],availability=ARRAY['Horario flexible'] where id=$1",
      [alice],
    );
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${bob}',true)`);
    expect(
      (await db.query("select looking_for from public.profiles where id=$1", [alice])).rows,
    ).toHaveLength(0);
    await safetyGroup(80);
    expect(
      (
        await db.query<{ looking_for: string[] }>(
          "select looking_for from public.profiles where id=$1",
          [alice],
        )
      ).rows[0]!.looking_for,
    ).toEqual(["Hacer planes"]);
    expect(
      (
        await db.query("update public.profiles set looking_for='{}' where id=$1 returning id", [
          alice,
        ])
      ).rows,
    ).toHaveLength(0);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${alice}',true)`);
    await db.query(
      "update public.profiles set looking_for='{}',interest_tags='{}',availability='{}' where id=$1",
      [alice],
    );
    expect(
      (
        await db.query<{ looking_for: string[] }>(
          "select looking_for from public.profiles where id=$1",
          [alice],
        )
      ).rows[0]!.looking_for,
    ).toEqual([]);
    await db.exec("SET LOCAL ROLE anon");
    await expect(db.query("select looking_for from public.profiles")).rejects.toThrow(
      /permission denied/,
    );
  });
  it("rejects contact details or arbitrary values even outside the form", async () => {
    await db.exec(
      `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${alice}',true)`,
    );
    await expect(
      db.query(
        "update public.profiles set interest_tags=ARRAY['test@example.invalid'] where id=$1",
        [alice],
      ),
    ).rejects.toThrow(/check constraint/);
  });
});

async function pollFixture(index: number) {
  const { id } = await safetyGroup(index);
  const poll = `00000000-0000-4000-9000-${String(index).padStart(12, "0")}`;
  await db.exec(`SELECT set_config('request.jwt.claim.sub','${bob}',true)`);
  await db.query(
    "select public.create_group_poll($1,$2,'¿Cuándo quedamos?',ARRAY['Sábado','Domingo'])",
    [poll, id],
  );
  return { id, poll };
}
describe("group polls permissions and voting", () => {
  it("deduplicates creation, exposes only aggregate results and allows one changeable vote", async () => {
    const { id, poll } = await pollFixture(90);
    await db.query(
      "select public.create_group_poll($1,$2,'¿Cuándo quedamos?',ARRAY['Sábado','Domingo'])",
      [poll, id],
    );
    await db.query("select public.vote_group_poll($1,1)", [poll]);
    await db.query("select public.vote_group_poll($1,2)", [poll]);
    const result = (
      await db.query<{ data: any[] }>("select public.group_polls($1,0) as data", [id])
    ).rows[0]!.data;
    expect(result).toHaveLength(1);
    expect(result[0].my_vote).toBe(2);
    expect(result[0].options.map((o: any) => o.votes)).toEqual([0, 1]);
    expect(JSON.stringify(result)).not.toContain(bob);
    await db.query("select public.vote_group_poll($1,null)", [poll]);
    const empty = (await db.query<{ data: any[] }>("select public.group_polls($1,0) as data", [id]))
      .rows[0]!.data;
    expect(empty[0].options.map((o: any) => o.votes)).toEqual([0, 0]);
    await db.exec("RESET ROLE");
    expect(
      (
        await db.query<{ n: number }>(
          "select count(*)::int as n from public.notifications where kind='poll' and event_id=$1",
          [poll],
        )
      ).rows[0]!.n,
    ).toBe(2);
  });
  it("rejects voting by a former group member", async () => {
    const { id, poll } = await pollFixture(91);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${carol}',true)`);
    await db.query(
      "update public.user_interests set reaction='pass' where user_id=$1 and interest_id=(select interest_id from public.groups where id=$2)",
      [carol, id],
    );
    await expect(db.query("select public.vote_group_poll($1,1)", [poll])).rejects.toThrow(
      "AFIN_POLL_FORBIDDEN",
    );
  });
  it("closes under author permission, excludes departed votes and prevents later voting", async () => {
    const { id, poll } = await pollFixture(92);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${carol}',true)`);
    await db.query("select public.vote_group_poll($1,1)", [poll]);
    await db.query(
      "update public.user_interests set reaction='pass' where user_id=$1 and interest_id=(select interest_id from public.groups where id=$2)",
      [carol, id],
    );
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${bob}',true)`);
    const result = (
      await db.query<{ data: any[] }>("select public.group_polls($1,0) as data", [id])
    ).rows[0]!.data;
    expect(result[0].options[0].votes).toBe(0);
    await db.query("select public.close_group_poll($1)", [poll]);
    await expect(db.query("select public.vote_group_poll($1,2)", [poll])).rejects.toThrow(
      "AFIN_POLL_CLOSED",
    );
  });
  it("prevents a regular member closing another author’s poll", async () => {
    const { poll } = await pollFixture(93);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${carol}',true)`);
    await expect(db.query("select public.close_group_poll($1)", [poll])).rejects.toThrow(
      "AFIN_POLL_FORBIDDEN",
    );
  });
  it("rejects out of range choices", async () => {
    const { poll } = await pollFixture(94);
    await expect(db.query("select public.vote_group_poll($1,3)", [poll])).rejects.toThrow(
      "AFIN_POLL_INVALID",
    );
  });
  it("rejects duplicate option labels", async () => {
    const { id } = await safetyGroup(95);
    await expect(
      db.query(
        "select public.create_group_poll(gen_random_uuid(),$1,'Pregunta válida',ARRAY['Igual',' igual '])",
        [id],
      ),
    ).rejects.toThrow("AFIN_POLL_INVALID");
  });
  it("does not grant direct access to individual votes", async () => {
    await pollFixture(96);
    await expect(db.query("select * from private.poll_votes")).rejects.toThrow(/permission denied/);
  });
  it("does not expose polls to anonymous clients", async () => {
    const { id } = await pollFixture(97);
    await db.exec("SET LOCAL ROLE anon");
    await expect(db.query("select public.group_polls($1,0)", [id])).rejects.toThrow(
      /permission denied/,
    );
  });
});

describe("poll moderation and blocks", () => {
  it("lets a group creator close a member’s poll", async () => {
    const { poll } = await pollFixture(98);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${alice}',true)`);
    await db.query("select public.close_group_poll($1)", [poll]);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${bob}',true)`);
    await expect(db.query("select public.vote_group_poll($1,1)", [poll])).rejects.toThrow(
      "AFIN_POLL_CLOSED",
    );
  });
  it("hides blocked authors’ polls and suppresses their creation notice", async () => {
    const { id } = await safetyGroup(99);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${carol}',true)`);
    await db.query("select public.set_user_block($1,true)", [bob]);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${bob}',true)`);
    const poll = "00000000-0000-4000-9000-000000000099";
    await db.query("select public.create_group_poll($1,$2,'Qué hacemos',ARRAY['Cine','Paseo'])", [
      poll,
      id,
    ]);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${carol}',true)`);
    expect(
      (await db.query<{ data: any[] }>("select public.group_polls($1,0) as data", [id])).rows[0]!
        .data,
    ).toEqual([]);
    expect(
      (
        await db.query("select id from public.notifications where kind='poll' and event_id=$1", [
          poll,
        ])
      ).rows,
    ).toHaveLength(0);
  });
  it("does not treat a deleted author as permission to close", async () => {
    const { poll } = await pollFixture(100);
    await db.exec("RESET ROLE");
    await db.query("delete from auth.users where id=$1", [bob]);
    await db.exec(
      `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${carol}',true)`,
    );
    await expect(db.query("select public.close_group_poll($1)", [poll])).rejects.toThrow(
      "AFIN_POLL_FORBIDDEN",
    );
  });
});

describe("group creator attribution", () => {
  it("returns only creator name to members and retains attribution after creator leaves", async () => {
    const { id, interest } = await safetyGroup(110);
    const result = (await db.query("select * from public.group_creator($1)", [id])).rows;
    expect(result).toEqual([{ kind: "person", display_name: "qa-alice", is_self: false }]);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${alice}',true)`);
    await db.query(
      "update public.user_interests set reaction='pass' where user_id=$1 and interest_id=$2",
      [alice, interest],
    );
    expect(
      (await db.query<{ is_self: boolean }>("select * from public.group_creator($1)", [id]))
        .rows[0]!.is_self,
    ).toBe(true);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${bob}',true)`);
    expect(
      (await db.query<{ display_name: string }>("select * from public.group_creator($1)", [id]))
        .rows[0]!.display_name,
    ).toBe("qa-alice");
  });
  it("shows creator attribution to signed-in catalog viewers without exposing full profiles", async () => {
    const id = await createCustom(111, alice);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${carol}',true)`);
    expect((await db.query("select * from public.group_creator($1)", [id])).rows).toEqual([
      { kind: "person", display_name: "qa-alice", is_self: false },
    ]);
    expect(
      (await db.query("select * from public.profiles where id=$1", [alice])).rows,
    ).toHaveLength(0);
  });
});

describe("creator and administrator group removal", () => {
  it("lets an administrator remove another creator’s group and keeps an audit snapshot", async () => {
    const { id, interest } = await safetyGroup(120);
    await db.exec("RESET ROLE");
    await db.query("insert into private.app_moderators(user_id) values($1)", [carol]);
    await db.exec(
      `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${carol}',true)`,
    );
    expect(
      (
        await db.query<{ allowed: boolean }>(
          "select public.can_delete_custom_group($1) as allowed",
          [id],
        )
      ).rows[0]!.allowed,
    ).toBe(true);
    await db.query("select public.delete_custom_group($1,'Fotografía al atardecer')", [id]);
    expect((await db.query("select id from public.groups where id=$1", [id])).rows).toHaveLength(0);
    expect(
      (await db.query("select id from public.interests where id=$1", [interest])).rows,
    ).toHaveLength(0);
    await db.exec("RESET ROLE");
    const audit = (
      await db.query<{ notes: string; group_id: string | null }>(
        "select notes,group_id from private.moderation_actions where action='delete_group'",
      )
    ).rows[0]!;
    expect(audit.group_id).toBeNull();
    expect(JSON.parse(audit.notes)).toMatchObject({
      deleted_group_id: id,
      authority: "administrator",
    });
  });
  it("denies normal members even if they know the exact group name", async () => {
    const { id } = await safetyGroup(121);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${bob}',true)`);
    await expect(
      db.query("select public.delete_custom_group($1,'Fotografía al atardecer')", [id]),
    ).rejects.toThrow("AFIN_GROUP_DELETE_FORBIDDEN");
  });
  it("requires administrator confirmation and can remove automatic catalog groups", async () => {
    for (const user of [alice, bob, carol]) await like(0, user);
    await db.exec("RESET ROLE");
    const id = (
      await db.query<{ id: string }>("select id from public.groups where interest_id=$1", [
        topics[0],
      ])
    ).rows[0]!.id;
    await db.query("insert into private.app_moderators(user_id) values($1)", [carol]);
    const name = (
      await db.query<{ name: string }>("select name from public.groups where id=$1", [id])
    ).rows[0]!.name;
    await db.exec(
      `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${carol}',true)`,
    );
    await db.query("select public.delete_custom_group($1,$2)", [id, name]);
    expect((await db.query("select id from public.groups where id=$1", [id])).rows).toHaveLength(0);
  });
  it("rejects an incorrect confirmation for administrators", async () => {
    const { id } = await safetyGroup(122);
    await db.exec("RESET ROLE");
    await db.query("insert into private.app_moderators(user_id) values($1)", [carol]);
    await db.exec(
      `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${carol}',true)`,
    );
    await expect(
      db.query("select public.delete_custom_group($1,'nombre incorrecto')", [id]),
    ).rejects.toThrow("AFIN_GROUP_CONFIRMATION");
  });
});

describe("account deletion cleanup", () => {
  it("removes personal content, owned groups and participation, preserves other groups and prevents resurrection", async () => {
    const { id: owned } = await safetyGroup(130);
    const { id: other, message } = await safetyGroup(131);
    await db.exec("RESET ROLE");
    await db.query("update private.group_creation_requests set user_id=$1 where group_id=$2", [
      bob,
      other,
    ]);
    await db.query(
      "insert into public.messages(group_id,user_id,content) values($1,$2,'Mensaje de Alice')",
      [other, alice],
    );
    await db.query("delete from auth.users where id=$1", [alice]);
    expect((await db.query("select id from public.groups where id=$1", [owned])).rows).toHaveLength(
      0,
    );
    expect((await db.query("select id from public.groups where id=$1", [other])).rows).toHaveLength(
      1,
    );
    for (const table of ["profiles", "user_interests", "group_members"]) {
      const col = table === "profiles" ? "id" : "user_id";
      expect(
        (await db.query(`select * from public.${table} where ${col}=$1`, [alice])).rows,
      ).toHaveLength(0);
    }
    expect(
      (await db.query("select id from public.messages where user_id=$1", [alice])).rows,
    ).toHaveLength(0);
    expect(
      (await db.query("select id from public.messages where id=$1", [message])).rows,
    ).toHaveLength(1);
    await db.exec(
      `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${carol}',true)`,
    );
    await expect(
      db.query(
        "select public.create_custom_group($1,'No recrear','No debe resucitar el grupo','Otros','online',null,null,null)",
        [owned],
      ),
    ).rejects.toThrow("AFIN_GROUP_ALREADY_DELETED");
  });
  it("keeps restricted evidence while removing messages and identifying target name", async () => {
    const { id, message } = await safetyGroup(132);
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${carol}',true)`);
    const report = (
      await db.query<{ id: string }>(
        "select public.report_user($1,$2,$3,'spam','Evidencia necesaria') as id",
        [id, bob, message],
      )
    ).rows[0]!.id;
    await db.exec("RESET ROLE");
    await db.query("delete from auth.users where id=$1", [bob]);
    const evidence = (
      await db.query<{ target_id: string | null; target_name: string; message_snapshot: string }>(
        "select target_id,target_name,message_snapshot from private.safety_reports where id=$1",
        [report],
      )
    ).rows[0]!;
    expect(evidence.target_id).toBeNull();
    expect(evidence.target_name).toBe("Cuenta eliminada");
    expect(evidence.message_snapshot).toBe("Contenido de prueba");
    expect(
      (await db.query("select id from public.messages where id=$1", [message])).rows,
    ).toHaveLength(0);
  });
});

describe("notification deletion ownership", () => {
  it("deletes only one own notice and leaves other recipients and group content intact", async () => {
    const group = await createCustom(140, alice);
    await createCustom(141, bob);
    await db.exec(
      `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${alice}',true)`,
    );
    const own = (
      await db.query<{ id: string }>(
        "select id from public.notifications where recipient_id=$1 order by id",
        [alice],
      )
    ).rows;
    expect(own.length).toBeGreaterThan(0);
    expect(
      (await db.query("delete from public.notifications where recipient_id=$1 returning id", [bob]))
        .rows,
    ).toHaveLength(0);
    expect(
      (await db.query("delete from public.notifications where id=$1 returning id", [own[0]!.id]))
        .rows,
    ).toEqual([own[0]]);
    expect(
      (await db.query("select id from public.notifications where id=$1", [own[0]!.id])).rows,
    ).toHaveLength(0);
    await db.exec("RESET ROLE");
    expect(
      (await db.query("select id from public.notifications where recipient_id=$1", [bob])).rows
        .length,
    ).toBeGreaterThan(0);
    expect((await db.query("select id from public.groups where id=$1", [group])).rows).toHaveLength(
      1,
    );
    expect(
      (
        await db.query(
          "select count(*)::int as n from public.notifications where recipient_id=$1",
          [alice],
        )
      ).rows[0],
    ).toEqual({ n: own.length - 1 });
  });
  it("does not grant anonymous deletion", async () => {
    expect(
      (
        await db.query(
          "select has_table_privilege('anon','public.notifications','DELETE') as allowed",
        )
      ).rows,
    ).toEqual([{ allowed: false }]);
  });
});

describe("free launch plan selection", () => {
  it("activates only the caller's plan and records launch access without permitting table writes", async () => {
    await db.exec(
      `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${alice}',true)`,
    );
    expect(
      (await db.query("select public.choose_free_launch_plan('premium') as plan")).rows,
    ).toEqual([{ plan: "premium" }]);
    expect(
      (await db.query("select user_id,plan,status,access_source from public.account_subscriptions"))
        .rows,
    ).toEqual([{ user_id: alice, plan: "premium", status: "active", access_source: "launch" }]);
    await db.exec("SAVEPOINT forbidden");
    await expect(
      db.exec("update public.account_subscriptions set plan='premium'"),
    ).rejects.toThrow();
    await db.exec("ROLLBACK TO forbidden; RESET ROLE");
    expect(
      (await db.query("select plan from public.account_subscriptions where user_id=$1", [bob]))
        .rows,
    ).toEqual([{ plan: "free" }]);
  });
  it("enforces five slots for Pro and unlimited slots for Premium, without losing groups on rejected downgrade", async () => {
    await db.exec(
      `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${alice}',true); SELECT public.choose_free_launch_plan('pro'); RESET ROLE`,
    );
    for (let i = 0; i < 5; i++) await like(i);
    await blocked(5, "AFIN_GROUP_LIMIT");
    await db.exec(
      `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${alice}',true); SELECT public.choose_free_launch_plan('premium'); RESET ROLE`,
    );
    await like(5);
    await like(6);
    await db.exec(
      `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${alice}',true); SAVEPOINT smaller`,
    );
    await expect(db.query("select public.choose_free_launch_plan('pro')")).rejects.toThrow(
      "AFIN_PLAN_TOO_SMALL",
    );
    await db.exec("ROLLBACK TO smaller");
    expect((await db.query("select plan from public.account_subscriptions")).rows).toEqual([
      { plan: "premium" },
    ]);
    expect(
      (await db.query("select count(*)::int as n from public.user_interests where reaction='like'"))
        .rows,
    ).toEqual([{ n: 7 }]);
  });
  it("can be disabled on the server and rejects invalid plans and anonymous selection", async () => {
    await db.exec("SET LOCAL ROLE anon");
    expect((await db.query("select public.launch_plans_available() as available")).rows).toEqual([
      { available: true },
    ]);
    await db.exec("SAVEPOINT anonymous");
    await expect(db.query("select public.choose_free_launch_plan('premium')")).rejects.toThrow();
    await db.exec(
      `ROLLBACK TO anonymous; RESET ROLE; UPDATE private.launch_plan_settings SET enabled=false; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${alice}',true); SAVEPOINT closed`,
    );
    await expect(db.query("select public.choose_free_launch_plan('premium')")).rejects.toThrow(
      "AFIN_LAUNCH_CLOSED",
    );
    await db.exec("ROLLBACK TO closed; SAVEPOINT invalid");
    await expect(db.query("select public.choose_free_launch_plan('admin')")).rejects.toThrow(
      "AFIN_INVALID_PLAN",
    );
    await db.exec("ROLLBACK TO invalid; SAVEPOINT no_identity");
    await db.exec("SELECT set_config('request.jwt.claim.sub','',true)");
    await expect(db.query("select public.choose_free_launch_plan('premium')")).rejects.toThrow(
      "AFIN_AUTH_REQUIRED",
    );
    await db.exec("ROLLBACK TO no_identity; RESET ROLE");
    expect(
      (await db.query("select plan from public.account_subscriptions where user_id=$1", [alice]))
        .rows,
    ).toEqual([{ plan: "free" }]);
  });
});

// Private groups exercise real RLS and the same quota/membership triggers as the app.
async function rpcAs<T>(user: string, sql: string, args: unknown[] = []) {
  await db.exec(
    `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${user}',true);`,
  );
  const rows = (await db.query<T>(sql, args)).rows;
  await db.exec("RESET ROLE");
  return rows;
}
async function privateGroup(icon: string | null = null) {
  return (
    await rpcAs<{ id: string }>(
      alice,
      `select public.create_group_with_options(gen_random_uuid(),'Private QA','Private description','Other','online',null,null,null,'private',$1) as id`,
      [icon],
    )
  )[0]!.id;
}
async function expectDenied(user: string, sql: string, args: unknown[] = [], message?: string) {
  await db.exec("SAVEPOINT privacy_denied");
  let error: unknown;
  try {
    await rpcAs(user, sql, args);
  } catch (cause) {
    error = cause;
  }
  await db.exec("ROLLBACK TO SAVEPOINT privacy_denied; RESET ROLE");
  expect(error).toBeTruthy();
  if (message) expect(String(error)).toContain(message);
}
it("hides private groups, topics, counts, creator attribution and landing cards from outsiders", async () => {
  const id = await privateGroup();
  const topic = (
    await db.query<{ interest_id: string }>("select interest_id from groups where id=$1", [id])
  ).rows[0]!.interest_id;
  expect(await rpcAs(bob, "select id from groups where id=$1", [id])).toHaveLength(0);
  expect(await rpcAs(bob, "select id from interests where id=$1", [topic])).toHaveLength(0);
  expect(
    await rpcAs(bob, "select * from public.group_member_counts() where group_id=$1", [id]),
  ).toHaveLength(0);
  expect(
    await rpcAs(bob, "select * from public.interest_like_counts() where interest_id=$1", [topic]),
  ).toHaveLength(0);
  expect(await rpcAs(bob, "select * from public.group_creator($1)", [id])).toHaveLength(0);
  expect((await db.query("select * from landing_groups where id=$1", [id])).rows).toHaveLength(0);
  expect(
    (
      await db.query("select * from notifications where group_id=$1 and recipient_id<>$2", [
        id,
        alice,
      ])
    ).rows,
  ).toHaveLength(0);
  await expectDenied(
    bob,
    "insert into user_interests(user_id,interest_id,reaction) values($1,$2,'like')",
    [bob, topic],
    "AFIN_PRIVATE_INVITATION_REQUIRED",
  );
  await expectDenied(
    bob,
    "select public.create_group_invitation($1)",
    [id],
    "AFIN_INVITATION_FORBIDDEN",
  );
});
it("only accepts a valid administrator-issued invitation once and blocks reuse after leaving", async () => {
  const id = await privateGroup();
  const invitation = (
    await rpcAs<{ invite: { id: string; token: string } }>(
      alice,
      "select public.create_group_invitation($1) as invite",
      [id],
    )
  )[0]!.invite;
  expect(
    (
      await rpcAs<{ id: string }>(bob, "select public.accept_group_invitation($1) as id", [
        invitation.token,
      ])
    )[0]!.id,
  ).toBe(id);
  expect(await rpcAs(bob, "select id from groups where id=$1", [id])).toHaveLength(1);
  expect(await rpcAs(carol, "select id from groups where id=$1", [id])).toHaveLength(0);
  await expectDenied(
    carol,
    "select public.accept_group_invitation($1)",
    [invitation.token],
    "AFIN_INVALID_INVITATION",
  );
  await expectDenied(
    bob,
    "select public.revoke_group_invitation($1)",
    [invitation.id],
    "AFIN_INVITATION_FORBIDDEN",
  );
  const topic = (
    await db.query<{ interest_id: string }>("select interest_id from groups where id=$1", [id])
  ).rows[0]!.interest_id;
  await rpcAs(
    bob,
    "update user_interests set reaction='pass' where interest_id=$1 and user_id=$2",
    [topic, bob],
  );
  await expectDenied(
    bob,
    "select public.accept_group_invitation($1)",
    [invitation.token],
    "AFIN_INVALID_INVITATION",
  );
  const revoked = (
    await rpcAs<{ invite: { id: string; token: string } }>(
      alice,
      "select public.create_group_invitation($1) as invite",
      [id],
    )
  )[0]!.invite;
  await rpcAs(alice, "select public.revoke_group_invitation($1)", [revoked.id]);
  await expectDenied(
    carol,
    "select public.accept_group_invitation($1)",
    [revoked.token],
    "AFIN_INVALID_INVITATION",
  );
  const expired = (
    await rpcAs<{ invite: { id: string; token: string } }>(
      alice,
      "select public.create_group_invitation($1) as invite",
      [id],
    )
  )[0]!.invite;
  await db.query(
    "update private.group_invitations set expires_at=now()-interval '1 minute' where id=$1",
    [expired.id],
  );
  await expectDenied(
    carol,
    "select public.accept_group_invitation($1)",
    [expired.token],
    "AFIN_INVALID_INVITATION",
  );
});
it("preserves private invitations when the invitee has no group slots", async () => {
  const id = await privateGroup();
  for (let i = 0; i < 3; i++) await like(i, bob);
  const invitation = (
    await rpcAs<{ invite: { id: string; token: string } }>(
      alice,
      "select public.create_group_invitation($1) as invite",
      [id],
    )
  )[0]!.invite;
  await expectDenied(
    bob,
    "select public.accept_group_invitation($1)",
    [invitation.token],
    "AFIN_GROUP_LIMIT",
  );
  expect(
    (
      await db.query<{ used_by: string | null }>(
        "select used_by from private.group_invitations where id=$1",
        [invitation.id],
      )
    ).rows[0]!.used_by,
  ).toBeNull();
});
it("activates administration only after the configured Auth email has been verified", async () => {
  await db.query("update auth.users set email=$1 where id=$2", ["albert@afin3.com", alice]);
  expect((await rpcAs<{ ok: boolean }>(alice, "select public.admin_access() as ok"))[0]!.ok).toBe(
    false,
  );
  await db.query("update auth.users set email_confirmed_at=now() where id=$1", [alice]);
  expect((await rpcAs<{ ok: boolean }>(alice, "select public.admin_access() as ok"))[0]!.ok).toBe(
    true,
  );
  const id = await privateGroup();
  const catalog = (
    await rpcAs<{ result: { items: { id: string }[] } }>(
      alice,
      "select public.admin_catalog('groups','',0) as result",
    )
  )[0]!.result;
  expect(catalog.items.some((g) => g.id === id)).toBe(true);
  await expectDenied(bob, "select public.admin_catalog('users','',0)", [], "AFIN_ADMIN_REQUIRED");
  await db.query("update auth.users set raw_user_meta_data='{\"admin\":true}' where id=$1", [bob]);
  expect((await rpcAs<{ ok: boolean }>(bob, "select public.admin_access() as ok"))[0]!.ok).toBe(
    false,
  );
});

it("protects group images using group visibility and rejects someone else’s image path", async () => {
  const id = (await db.query<{ id: string }>("select gen_random_uuid() as id")).rows[0]!.id;
  const icon = `${alice}/${id}.webp`;
  await rpcAs(alice, "insert into storage.objects(bucket_id,name) values('group-icons',$1)", [
    icon,
  ]);
  await rpcAs(
    alice,
    "select public.create_group_with_options($1,'Private image','A private image test','Other','online',null,null,null,'private',$2)",
    [id, icon],
  );
  expect(
    await rpcAs(bob, "select name from storage.objects where bucket_id='group-icons'"),
  ).toHaveLength(0);
  expect(
    await rpcAs(alice, "select name from storage.objects where bucket_id='group-icons'"),
  ).toHaveLength(1);
  await expectDenied(
    bob,
    "select public.create_group_with_options(gen_random_uuid(),'Wrong image','An invalid image test','Other','online',null,null,null,'public',$1)",
    [icon],
    "AFIN_INVALID_GROUP_ICON",
  );
  const invitation = (
    await rpcAs<{ invite: { token: string } }>(
      alice,
      "select public.create_group_invitation($1) as invite",
      [id],
    )
  )[0]!.invite;
  await rpcAs(bob, "select public.accept_group_invitation($1)", [invitation.token]);
  expect(
    await rpcAs(bob, "select name from storage.objects where bucket_id='group-icons'"),
  ).toHaveLength(1);
});

describe("empty group lifecycle", () => {
  it("keeps a group active until its last member leaves, retains content, and reactivates the same group", async () => {
    const id = await createCustom(210);
    await db.exec("RESET ROLE");
    const topic = (
      await db.query<{ interest_id: string }>("select interest_id from groups where id=$1", [id])
    ).rows[0]!.interest_id;
    const messages = (await db.query("select id from messages where group_id=$1", [id])).rows;
    await rpcAs(
      bob,
      "insert into user_interests(user_id,interest_id,reaction) values(auth.uid(),$1,'like')",
      [topic],
    );
    const leave = (user: string) =>
      rpcAs(
        user,
        "update user_interests set reaction='pass' where user_id=auth.uid() and interest_id=$1",
        [topic],
      );
    await leave(alice);
    expect((await db.query("select is_active from groups where id=$1", [id])).rows).toEqual([
      { is_active: true },
    ]);
    await leave(bob);
    expect((await db.query("select is_active from groups where id=$1", [id])).rows).toEqual([
      { is_active: false },
    ]);
    expect((await db.query("select id from landing_groups where id=$1", [id])).rows).toEqual([]);
    expect((await db.query("select id from messages where group_id=$1", [id])).rows).toEqual(
      messages,
    );
    await rpcAs(
      bob,
      "update user_interests set reaction='like' where user_id=auth.uid() and interest_id=$1",
      [topic],
    );
    expect(
      (await db.query("select id,is_active from groups where interest_id=$1", [topic])).rows,
    ).toEqual([{ id, is_active: true }]);
    expect((await db.query("select id from landing_groups where id=$1", [id])).rows).toEqual([
      { id },
    ]);
  });
  it("deactivates on account deletion and keeps private reactivation invitation-only", async () => {
    const id = await privateGroup();
    const topic = (
      await db.query<{ interest_id: string }>("select interest_id from groups where id=$1", [id])
    ).rows[0]!.interest_id;
    const token = (
      await rpcAs<{ invite: { token: string } }>(
        alice,
        "select public.create_group_invitation($1) as invite",
        [id],
      )
    )[0]!.invite.token;
    await rpcAs(
      alice,
      "update user_interests set reaction='pass' where user_id=auth.uid() and interest_id=$1",
      [topic],
    );
    expect((await db.query("select is_active from groups where id=$1", [id])).rows).toEqual([
      { is_active: false },
    ]);
    await expectDenied(
      bob,
      "insert into user_interests(user_id,interest_id,reaction) values(auth.uid(),$1,'like')",
      [topic],
    );
    await rpcAs(bob, "select public.accept_group_invitation($1)", [token]);
    expect((await db.query("select is_active from groups where id=$1", [id])).rows).toEqual([
      { is_active: true },
    ]);
    expect((await db.query("select id from landing_groups where id=$1", [id])).rows).toEqual([]);
    await db.query("delete from auth.users where id=$1", [bob]);
    expect((await db.query("select is_active from groups where id=$1", [id])).rows).toEqual([
      { is_active: false },
    ]);
  });
});

describe("administrator group summary states", () => {
  it("includes two- and one-person forming topics, hides empty groups by default, and distinguishes actual members", async () => {
    await like(0, alice);
    await like(0, bob);
    await like(1, alice);
    const empty = await createCustom(220);
    await db.exec("RESET ROLE");
    const topic = (
      await db.query<{ interest_id: string }>("select interest_id from groups where id=$1", [empty])
    ).rows[0]!.interest_id;
    await rpcAs(
      alice,
      "update user_interests set reaction='pass' where user_id=auth.uid() and interest_id=$1",
      [topic],
    );
    const active = await createCustom(221);
    await db.exec("RESET ROLE");
    await db.query("insert into private.app_moderators(user_id) values($1)", [alice]);
    const get = async (state: string, search = "", offset = 0) =>
      (
        await rpcAs<{
          data: {
            total: number;
            items: { id: string; state: string; members: number; interested: number }[];
          };
        }>(alice, "select public.admin_groups_catalog($1,$2,$3) as data", [search, offset, state])
      )[0]!.data;
    const current = await get("current");
    expect(current.total).toBe(3);
    expect(current.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: topics[0], state: "forming", members: 0, interested: 2 }),
        expect.objectContaining({ id: topics[1], state: "forming", members: 0, interested: 1 }),
        expect.objectContaining({ id: active, state: "active", members: 1 }),
      ]),
    );
    expect(current.items.some((x) => x.id === empty)).toBe(false);
    expect((await get("inactive")).items).toEqual([
      expect.objectContaining({ id: empty, state: "inactive", members: 0 }),
    ]);
    expect((await get("all")).total).toBe(4);
    expect((await get("forming")).total).toBe(2);
    expect((await get("active")).items).toEqual([
      expect.objectContaining({ id: active, state: "active", members: 1 }),
    ]);
    expect((await get("all", "Fotografía al atardecer")).total).toBe(2);
    expect((await get("all", "", 50)).items).toEqual([]);
    await expectDenied(
      bob,
      "select public.admin_groups_catalog('',0,'all')",
      [],
      "AFIN_ADMIN_REQUIRED",
    );
  });
});

it("only exposes current participant names through the administrator summary, including private and forming groups", async () => {
  const id = await privateGroup();
  await like(0, alice);
  await like(0, bob);
  const topic = (
    await db.query<{ interest_id: string }>("select interest_id from groups where id=$1", [id])
  ).rows[0]!.interest_id;
  await db.query("insert into private.app_moderators(user_id) values($1)", [carol]);
  const summary = async () =>
    (
      await rpcAs<{ result: { items: { id: string; participant_names: string[] }[] } }>(
        carol,
        "select public.admin_groups_catalog('',0,'all') as result",
      )
    )[0]!.result.items;
  let rows = await summary();
  expect(rows.find((x) => x.id === id)?.participant_names).toEqual(["qa-alice"]);
  expect(rows.find((x) => x.id === topics[0])?.participant_names).toEqual(["qa-alice", "qa-bob"]);
  expect(await rpcAs(carol, "select id from profiles where id=$1", [alice])).toEqual([]);
  expect(await rpcAs(carol, "select user_id from group_members where group_id=$1", [id])).toEqual(
    [],
  );
  await expectDenied(
    bob,
    "select public.admin_groups_catalog('',0,'all')",
    [],
    "AFIN_ADMIN_REQUIRED",
  );
  await rpcAs(alice, "update profiles set display_name='Updated Alice' where id=auth.uid()");
  rows = await summary();
  expect(rows.find((x) => x.id === id)?.participant_names).toEqual(["Updated Alice"]);
  await rpcAs(
    alice,
    "update user_interests set reaction='pass' where user_id=auth.uid() and interest_id=$1",
    [topic],
  );
  await rpcAs(
    bob,
    "update user_interests set reaction='pass' where user_id=auth.uid() and interest_id=$1",
    [topics[0]],
  );
  rows = await summary();
  expect(rows.find((x) => x.id === id)?.participant_names).toEqual([]);
  expect(rows.find((x) => x.id === topics[0])?.participant_names).toEqual(["Updated Alice"]);
});

it("counts all user signups, separating active memberships from forming topics without requiring shared groups", async () => {
  await createCustom(230);
  await db.exec("RESET ROLE");
  await like(0, alice);
  await like(1, alice);
  await like(0, bob);
  await like(1, bob);
  await like(2, bob);
  await db.query("insert into private.app_moderators(user_id) values($1)", [carol]);
  const summary = async () =>
    (
      await rpcAs<{
        result: {
          items: { id: string; groups: number; groups_active: number; groups_forming: number }[];
        };
      }>(carol, "select public.admin_catalog('users','',0) as result")
    )[0]!.result.items;
  let rows = await summary();
  expect(rows.find((x) => x.id === alice)).toMatchObject({
    groups: 3,
    groups_active: 1,
    groups_forming: 2,
  });
  expect(rows.find((x) => x.id === bob)).toMatchObject({
    groups: 3,
    groups_active: 0,
    groups_forming: 3,
  });
  expect(rows.find((x) => x.id === carol)).toMatchObject({
    groups: 0,
    groups_active: 0,
    groups_forming: 0,
  });
  await rpcAs(
    bob,
    "update user_interests set reaction='pass' where user_id=auth.uid() and interest_id=$1",
    [topics[2]],
  );
  rows = await summary();
  expect(rows.find((x) => x.id === bob)).toMatchObject({
    groups: 2,
    groups_active: 0,
    groups_forming: 2,
  });
  expect(rows.find((x) => x.id === alice)?.groups).toBe(3);
  await expectDenied(alice, "select public.admin_catalog('users','',0)", [], "AFIN_ADMIN_REQUIRED");
});
