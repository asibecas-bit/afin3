// @vitest-environment node
import { expect, it, vi } from "vitest";
import { removeAccountPhotos } from "../../supabase/functions/delete-account/photos";
it("removes all pages under the verified caller folder", async () => {
  const list = vi
    .fn()
    .mockResolvedValueOnce({
      data: Array.from({ length: 100 }, (_, i) => ({ id: String(i), name: `${i}.webp` })),
      error: null,
    })
    .mockResolvedValueOnce({ data: [{ id: "last", name: "last.webp" }], error: null });
  const remove = vi.fn().mockResolvedValue({ error: null });
  expect(await removeAccountPhotos({ list, remove }, "caller")).toBe(true);
  expect(list).toHaveBeenNthCalledWith(1, "caller", { limit: 100 });
  expect(remove.mock.calls[1]![0]).toEqual(["caller/last.webp"]);
});
it("stops on storage errors instead of allowing Auth deletion", async () => {
  const remove = vi.fn();
  const list = vi.fn().mockResolvedValue({ data: null, error: new Error() });
  expect(await removeAccountPhotos({ list, remove }, "caller")).toBe(false);
  expect(remove).not.toHaveBeenCalled();
  list.mockResolvedValue({ data: [{ id: "a", name: "a.webp" }], error: null });
  remove.mockResolvedValue({ error: new Error() });
  expect(await removeAccountPhotos({ list, remove }, "caller")).toBe(false);
});
