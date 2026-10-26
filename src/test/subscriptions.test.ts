// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const alice = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, raw_user_meta_data jsonb DEFAULT '{}');
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;
    INSERT INTO auth.users (id) VALUES ('${alice}');
  `);
  await db.exec(
    readFileSync(
      new URL("../../drizzle/migrations/0003_account_subscriptions.sql", import.meta.url),
      "utf8",
    ),
  );
}, 30_000);

afterAll(async () => {
  await db.close();
});

describe("subscription migration and access controls", () => {
  it("backfills existing users and ignores paid plan signup metadata", async () => {
    await db.exec(
      `INSERT INTO auth.users (id, raw_user_meta_data) VALUES ('${bob}', '{"plan":"premium","status":"active"}')`,
    );
    const { rows } = await db.query(
      "SELECT plan, status FROM public.account_subscriptions ORDER BY user_id",
    );
    expect(rows).toEqual([
      { plan: "free", status: "active" },
      { plan: "free", status: "active" },
    ]);
  });

  it("limits reads to the current user and denies paid plan writes", async () => {
    await db.exec(`SET ROLE authenticated; SET request.jwt.claim.sub = '${alice}'`);
    try {
      const { rows } = await db.query("SELECT user_id FROM public.account_subscriptions");
      expect(rows).toEqual([{ user_id: alice }]);
      await expect(
        db.exec("UPDATE public.account_subscriptions SET plan = 'premium'"),
      ).rejects.toThrow(/permission denied/);
      await expect(
        db.exec(
          `INSERT INTO public.account_subscriptions (user_id, plan) VALUES ('${alice}', 'premium')`,
        ),
      ).rejects.toThrow(/permission denied/);
      await expect(db.exec("DELETE FROM public.account_subscriptions")).rejects.toThrow(
        /permission denied/,
      );
    } finally {
      await db.exec("RESET ROLE");
    }
  });

  it("denies anonymous access", async () => {
    await db.exec("SET ROLE anon");
    try {
      await expect(db.query("SELECT * FROM public.account_subscriptions")).rejects.toThrow(
        /permission denied/,
      );
    } finally {
      await db.exec("RESET ROLE");
    }
  });
});
