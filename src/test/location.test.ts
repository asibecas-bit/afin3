// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { parseLocation } from "../lib/location";
const db = new PGlite();
const a = "00000000-0000-0000-0000-000000000101";
const b = "00000000-0000-0000-0000-000000000102";
const c = "00000000-0000-0000-0000-000000000103";
const topic = "00000000-0000-0000-0000-000000000201";
beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE TABLE public.user_interests(user_id uuid,interest_id uuid,reaction text);
    ALTER TABLE public.user_interests ENABLE ROW LEVEL SECURITY;
    CREATE POLICY own_reactions ON public.user_interests FOR ALL TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());
    GRANT SELECT ON public.user_interests TO authenticated;`);
  await db.exec(
    readFileSync(
      new URL(
        "../../supabase/migrations/20261027165800_add_private_location_preferences.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
}, 30_000);
beforeEach(async () => {
  await db.exec(`BEGIN; INSERT INTO auth.users VALUES('${a}'),('${b}'),('${c}');
    INSERT INTO public.location_preferences VALUES
    ('${a}','both','ES','Barcelona','Castelldefels'),
    ('${b}','both','ES',' BARCELONA ',' CASTELLDEFELS '),
    ('${c}','online',null,null,null);
    INSERT INTO public.user_interests VALUES('${a}','${topic}','like'),('${b}','${topic}','like'),('${c}','${topic}','like');
    SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${a}',true);`);
});
afterEach(async () => {
  await db.exec("ROLLBACK");
});
afterAll(async () => {
  await db.close();
});
async function denied(sql: string) {
  await db.exec("SAVEPOINT denied");
  await expect(db.exec(sql)).rejects.toThrow();
  await db.exec("ROLLBACK TO denied; RELEASE denied");
}
describe("private city matching", () => {
  it("only exposes own preferences and blocks spoofed writes", async () => {
    expect((await db.query("select user_id from public.location_preferences")).rows).toEqual([
      { user_id: a },
    ]);
    await denied(
      `INSERT INTO public.location_preferences VALUES('${b}','online',null,null,null) ON CONFLICT(user_id) DO UPDATE SET participation='online',country_code=null,region=null,city=null`,
    );
    const updated = await db.query(
      `UPDATE public.location_preferences SET city='Madrid' WHERE user_id='${b}' RETURNING user_id`,
    );
    expect(updated.rows).toHaveLength(0);
    expect(
      (
        await db.query(
          `DELETE FROM public.location_preferences WHERE user_id='${b}' RETURNING user_id`,
        )
      ).rows,
    ).toHaveLength(0);
  });
  it("matches normalized city and region, excludes self, and counts compatible online peers", async () => {
    expect((await db.query("select * from public.location_interest_matches()")).rows).toEqual([
      { interest_id: topic, local_people: 1, online_people: 2 },
    ]);
    await db.exec(
      `UPDATE public.location_preferences SET region='Otra provincia' WHERE user_id='${a}'`,
    );
    expect((await db.query("select * from public.location_interest_matches()")).rows).toEqual([
      { interest_id: topic, local_people: 0, online_people: 2 },
    ]);
  });
  it("separates countries and excludes passes and local-only peers from online results", async () => {
    await db.exec(
      `RESET ROLE; UPDATE public.user_interests SET reaction='pass' WHERE user_id='${c}'; UPDATE public.location_preferences SET participation='local',country_code='AR' WHERE user_id='${b}'; SET LOCAL ROLE authenticated;`,
    );
    expect((await db.query("select * from public.location_interest_matches()")).rows).toEqual([]);
  });
  it("online-only clears location and deleting preferences stops matching", async () => {
    await db.exec(
      `UPDATE public.location_preferences SET participation='online',country_code=null,region=null,city=null WHERE user_id='${a}'`,
    );
    expect((await db.query("select * from public.location_interest_matches()")).rows).toEqual([
      { interest_id: topic, local_people: 0, online_people: 2 },
    ]);
    await db.exec(`DELETE FROM public.location_preferences WHERE user_id='${a}'`);
    expect((await db.query("select * from public.location_interest_matches()")).rows).toEqual([]);
  });
  it("rejects missing cities and mixed online/location data", async () => {
    await denied(`UPDATE public.location_preferences SET city=null WHERE user_id='${a}'`);
    await denied(
      `UPDATE public.location_preferences SET participation='online' WHERE user_id='${a}'`,
    );
  });
  it("denies anonymous table and function access even with a forged subject", async () => {
    await db.exec("RESET ROLE; SET LOCAL ROLE anon;");
    await denied("SELECT * FROM public.location_preferences");
    await denied("SELECT * FROM public.location_interest_matches()");
    await denied("SELECT * FROM private.location_interest_matches()");
  });
  it("returns no matches for an authenticated role without a user identity", async () => {
    await db.exec("SELECT set_config('request.jwt.claim.sub','',true)");
    expect((await db.query("select * from public.location_interest_matches()")).rows).toEqual([]);
    expect((await db.query("select * from public.location_preferences")).rows).toEqual([]);
  });
});
describe("location input", () => {
  it("trims places and clears all place fields for online-only", () => {
    expect(
      parseLocation({
        participation: "both",
        country_code: "ES",
        region: " Barcelona ",
        city: "Sant  Boi",
      }),
    ).toEqual({ participation: "both", country_code: "ES", region: "Barcelona", city: "Sant Boi" });
    expect(
      parseLocation({
        participation: "online",
        country_code: "ES",
        region: "Barcelona",
        city: "Castelldefels",
      }),
    ).toEqual({ participation: "online", country_code: null, region: null, city: null });
    expect(() =>
      parseLocation({
        participation: "local",
        country_code: "ZZ",
        region: "Barcelona",
        city: "Castelldefels",
      }),
    ).toThrow();
    expect(() =>
      parseLocation({ participation: "local", country_code: "ES", region: "Barcelona", city: " " }),
    ).toThrow();
  });
});
