// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { createDeleteHandler } from "../../supabase/functions/delete-account/handler";
const now = 1793160000000;
const token = (timestamp: number) =>
  `header.${Buffer.from(JSON.stringify({ amr: [{ method: "password", timestamp }] })).toString("base64url")}.signature`;
const goodToken = token(now / 1000);
const deps = { getUser: vi.fn(), revoke: vi.fn(), remove: vi.fn(), now: () => now };
const handler = createDeleteHandler(deps);
const body = { confirmation: "ELIMINAR MI CUENTA", acknowledged: true };
const request = (value: unknown = body, bearer: string | undefined = goodToken) =>
  new Request("https://test.invalid/delete-account", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
    },
    body: JSON.stringify(value),
  });
beforeEach(() => {
  vi.clearAllMocks();
  deps.getUser.mockResolvedValue({ id: "caller" });
  deps.revoke.mockResolvedValue(true);
  deps.remove.mockResolvedValue(true);
});
it("requires authentication, explicit confirmation and rejects target IDs", async () => {
  expect((await handler(request(body, ""))).status).toBe(401);
  expect((await handler(request({ ...body, user_id: "victim" }))).status).toBe(400);
  expect((await handler(request({ confirmation: "incorrecta", acknowledged: true }))).status).toBe(
    400,
  );
  expect(deps.remove).not.toHaveBeenCalled();
});
it("deletes only the verified caller after revoking sessions", async () => {
  const response = await handler(request());
  expect(await response.json()).toEqual({ deleted: true });
  expect(deps.getUser).toHaveBeenCalledWith(goodToken);
  expect(deps.remove).toHaveBeenCalledWith("caller");
  expect(deps.revoke.mock.invocationCallOrder[0]).toBeLessThan(
    deps.remove.mock.invocationCallOrder[0]!,
  );
});
it("rejects stale or invalid authentication without deleting anything", async () => {
  expect((await handler(request(body, token(now / 1000 - 601)))).status).toBe(403);
  expect(deps.remove).not.toHaveBeenCalled();
  deps.getUser.mockResolvedValue(null);
  expect((await handler(request())).status).toBe(401);
  expect(deps.remove).not.toHaveBeenCalled();
});
it("does not delete when revocation fails and never reports failure as success", async () => {
  deps.revoke.mockResolvedValue(false);
  expect((await handler(request())).status).toBe(503);
  expect(deps.remove).not.toHaveBeenCalled();
  deps.revoke.mockResolvedValue(true);
  deps.remove.mockResolvedValue(false);
  expect(await (await handler(request())).json()).toEqual({ error: "AFIN_DELETE_FAILED" });
});
