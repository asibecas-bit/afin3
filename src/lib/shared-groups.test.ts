import { describe, expect, it } from "vitest";
import {
  allRows,
  sharedConnections,
  sharedGroupsByPerson,
  type SharedMembership,
} from "./shared-groups";
const row = (user_id: string, group_id: string, name = group_id): SharedMembership => ({
  user_id,
  group_id,
  groups: { name },
});
describe("shared group notices", () => {
  it("requires two distinct shared groups, excludes self and groups not belonging to the viewer", () => {
    const people = sharedGroupsByPerson("me", new Set(["a", "b"]), [
      row("me", "a"),
      row("me", "b"),
      row("ana", "a"),
      row("ana", "a"),
      row("ana", "b"),
      row("bob", "a"),
      row("bob", "hidden"),
      row("stranger", "hidden"),
    ]);
    expect([...people.keys()]).toEqual(["ana"]);
    expect([...people.get("ana")!.keys()]).toEqual(["a", "b"]);
  });
  it("keeps people with identical names separate and never displays an inaccessible profile", () => {
    const people = sharedGroupsByPerson("me", new Set(["a", "b"]), [
      row("one", "a"),
      row("one", "b"),
      row("two", "a"),
      row("two", "b"),
      row("hidden-profile", "a"),
      row("hidden-profile", "b"),
    ]);
    expect(
      sharedConnections(people, [
        { id: "one", display_name: "Alex" },
        { id: "two", display_name: "Alex" },
      ]).map((p) => p.userId),
    ).toEqual(["one", "two"]);
  });
  it("skips deleted groups and drops the notice when a shared membership disappears", () => {
    const memberships = [
      row("ana", "a"),
      row("ana", "b"),
      { user_id: "ana", group_id: "deleted", groups: null },
    ];
    expect(
      sharedGroupsByPerson("me", new Set(["a", "b", "deleted"]), memberships).get("ana")?.size,
    ).toBe(2);
    expect(sharedGroupsByPerson("me", new Set(["a"]), memberships).size).toBe(0);
  });
  it("reads all pages and surfaces an API failure instead of returning incomplete matches", async () => {
    const calls: number[] = [];
    const values = [1, 2, 3, 4, 5];
    expect(
      await allRows(async (from, to) => {
        calls.push(from);
        return { data: values.slice(from, to + 1), error: null };
      }, 2),
    ).toEqual(values);
    expect(calls).toEqual([0, 2, 4]);
    await expect(
      allRows(
        async (from) =>
          from === 0 ? { data: [1, 2], error: null } : { data: null, error: new Error("offline") },
        2,
      ),
    ).rejects.toThrow("offline");
  });
});
