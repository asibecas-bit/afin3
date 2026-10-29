import { describe, expect, it } from "vitest";
import { GROUP_THRESHOLD, groupProgress, progressLabel } from "./groups";

describe("group formation threshold", () => {
  it("needs 3 people with the same interest to form a group", () => {
    expect(GROUP_THRESHOLD).toBe(3);
  });

  it("is not ready with 2 interested people and 1 remains", () => {
    expect(groupProgress(2)).toMatchObject({ remaining: 1, ready: false });
  });

  it("is ready once 3 people share the interest", () => {
    expect(groupProgress(3)).toMatchObject({ remaining: 0, ready: true, percent: 100 });
  });

  it("tells a lone user that 2 more people are needed", () => {
    expect(progressLabel(1)).toBe("Faltan 2 personas para formar el grupo");
  });
});

