import { describe, expect, it } from "vitest";
import { effectivePlan } from "./plans";

describe("effectivePlan", () => {
  it("grants paid access only for recognised active plans", () => {
    expect(effectivePlan("pro", "active")).toBe("pro");
    expect(effectivePlan("premium", "active")).toBe("premium");
    for (const status of ["inactive", "past_due", "canceled", "unknown"]) {
      expect(effectivePlan("premium", status)).toBe("free");
    }
    expect(effectivePlan("admin", "active")).toBe("free");
  });
});
