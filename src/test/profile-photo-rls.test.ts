// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, expect, it } from "vitest";
const db = new PGlite();
const a = "00000000-0000-0000-0000-000000000101",
  b = "00000000-0000-0000-0000-000000000102",
  c = "00000000-0000-0000-0000-000000000103";
const path = `${a}/00000000-0000-0000-0000-000000000201.webp`;
let group: string;
beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
 create schema auth; create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth to authenticated,anon;
 create schema storage;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
 alter table storage.objects enable row level security;
 grant usage on schema storage to authenticated,anon;
 grant select,insert,update,delete on storage.objects to authenticated,anon;
 create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;`);
  for (const file of [
    "20261026184410_independent_afin_backend.sql",
    "20261026184544_tune_independent_access_policies.sql",
    "20261029133117_profile_photos.sql",
  ]) {
    await db.exec(
      readFileSync(new URL(`../../supabase/migrations/${file}`, import.meta.url), "utf8").replace(
        /ALTER PUBLICATION supabase_realtime ADD TABLE public\.(messages|notifications);/g,
        "",
      ),
    );
  }
  await db.exec(
    `insert into auth.users(id,email) values('${a}','a@example.invalid'),('${b}','b@example.invalid'),('${c}','c@example.invalid');`,
  );
  const topic = (await db.query<{ id: string }>("select id from interests limit 1")).rows[0]!.id;
  group = (
    await db.query<{ id: string }>(
      "insert into groups(interest_id,name,description) values($1,'QA','QA') returning id",
      [topic],
    )
  ).rows[0]!.id;
  await db.exec(`insert into group_members(group_id,user_id) values('${group}','${a}'),('${group}','${b}');
 update profiles set avatar_path='${path}' where id='${a}';
 insert into storage.objects(bucket_id,name) values('profile-photos','${path}'),('profile-photos','${a}/00000000-0000-0000-0000-000000000202.webp');`);
}, 30000);
afterAll(() => db.close());
async function as(user: string, query: string) {
  await db.exec(
    `begin;set local role authenticated;select set_config('request.jwt.claim.sub','${user}',true);`,
  );
  try {
    return await db.query(query);
  } finally {
    await db.exec("rollback");
  }
}
it("owner sees own photos; co-members see only the currently selected photo; strangers see none", async () => {
  expect((await as(a, "select * from storage.objects")).rows).toHaveLength(2);
  expect((await as(b, "select * from storage.objects")).rows).toHaveLength(1);
  expect((await as(c, "select * from storage.objects")).rows).toHaveLength(0);
  await db.exec("begin;set local role anon");
  expect((await db.query("select * from storage.objects")).rows).toHaveLength(0);
  await db.exec("rollback");
});
it("other users cannot overwrite, remove or upload into someone else's folder", async () => {
  expect(
    (await as(b, `delete from storage.objects where name='${path}' returning *`)).rows,
  ).toHaveLength(0);
  expect(
    (await as(b, `update storage.objects set name='changed' where name='${path}' returning *`))
      .rows,
  ).toHaveLength(0);
  await expect(
    as(
      b,
      `insert into storage.objects(bucket_id,name) values('profile-photos','${a}/00000000-0000-0000-0000-000000000299.webp')`,
    ),
  ).rejects.toThrow(/row-level security/);
  await expect(as(b, `update profiles set avatar_path='${path}' where id='${b}'`)).rejects.toThrow(
    /profile_photo_own_path/,
  );
  expect(
    (
      await as(
        a,
        `insert into storage.objects(bucket_id,name) values('profile-photos','${a}/00000000-0000-0000-0000-000000000299.webp') returning *`,
      )
    ).rows,
  ).toHaveLength(1);
});
it("losing the shared group removes permission to obtain a new photo URL", async () => {
  await db.exec(`delete from group_members where group_id='${group}' and user_id='${b}'`);
  expect((await as(b, "select * from storage.objects")).rows).toHaveLength(0);
});
