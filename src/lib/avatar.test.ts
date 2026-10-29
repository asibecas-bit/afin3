import { beforeEach, expect, it, vi } from "vitest";
import { prepareAvatar, saveAvatar, validateAvatar } from "./avatar";
const api = vi.hoisted(() => ({
  single: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
  update: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ single: api.single }) }), update: api.update }),
    storage: { from: () => ({ upload: api.upload, remove: api.remove }) },
  },
}));
beforeEach(() => {
  vi.resetAllMocks();
  api.update.mockReturnValue({
    eq: () => ({
      select: () => ({ single: async () => ({ data: { id: "owner" }, error: null }) }),
    }),
  });
  api.single.mockResolvedValue({ data: { avatar_path: "owner/old.webp" }, error: null });
  api.upload.mockResolvedValue({ error: null });
  api.remove.mockResolvedValue({ error: null });
  vi.stubGlobal(
    "Image",
    class {
      naturalWidth = 800;
      naturalHeight = 600;
      decode = async () => {};
      src = "";
    },
  );
  vi.stubGlobal("crypto", { randomUUID: () => "new" });
  URL.createObjectURL = vi.fn(() => "blob:test");
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: vi.fn(),
  } as any);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) =>
    callback(new Blob(["safe"], { type: "image/webp" })),
  );
});
it("rejects unsupported and oversized files before decoding", () => {
  expect(() => validateAvatar(new File(["x"], "x.svg", { type: "image/svg+xml" }))).toThrow(/JPG/);
  expect(() =>
    validateAvatar(
      new File([new Uint8Array(8 * 1024 * 1024 + 1)], "x.jpg", { type: "image/jpeg" }),
    ),
  ).toThrow(/8 MB/);
});
it("re-encodes a centered square and releases the source blob", async () => {
  const result = await prepareAvatar(new File(["photo"], "x.jpg", { type: "image/jpeg" }));
  expect(result.type).toBe("image/webp");
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test");
  const context = (HTMLCanvasElement.prototype.getContext as any).mock.results[0].value;
  expect(context.drawImage).toHaveBeenCalledWith(
    expect.anything(),
    100,
    0,
    600,
    600,
    0,
    0,
    512,
    512,
  );
});
it("uploads first, saves the pointer, then retires only the previous committed photo", async () => {
  api.single
    .mockResolvedValueOnce({ data: { avatar_path: "owner/old.webp" }, error: null })
    .mockResolvedValue({ data: { avatar_path: "owner/new.webp" }, error: null });
  await saveAvatar("owner", new File(["photo"], "x.png", { type: "image/png" }));
  expect(api.upload).toHaveBeenCalledWith(
    "owner/new.webp",
    expect.any(Blob),
    expect.objectContaining({ upsert: false }),
  );
  expect(api.update).toHaveBeenCalledWith({ avatar_path: "owner/new.webp" });
  expect(api.remove).toHaveBeenCalledWith(["owner/old.webp"]);
  expect(api.upload.mock.invocationCallOrder[0]).toBeLessThan(
    api.update.mock.invocationCallOrder[0]!,
  );
  expect(api.update.mock.invocationCallOrder[0]).toBeLessThan(
    api.remove.mock.invocationCallOrder[0]!,
  );
});
it("keeps the previous photo when upload or profile save fails", async () => {
  api.upload.mockResolvedValueOnce({ error: new Error("upload") });
  await expect(
    saveAvatar("owner", new File(["photo"], "x.png", { type: "image/png" })),
  ).rejects.toThrow("upload");
  expect(api.update).not.toHaveBeenCalled();
  api.update.mockReturnValue({
    eq: () => ({ select: () => ({ single: async () => ({ error: new Error("save") }) }) }),
  });
  await expect(
    saveAvatar("owner", new File(["photo"], "x.png", { type: "image/png" })),
  ).rejects.toThrow("save");
  expect(api.remove).toHaveBeenCalledWith(["owner/new.webp"]);
  expect(api.remove).not.toHaveBeenCalledWith(["owner/old.webp"]);
});
it("removes the pointer before deleting the file and reports a recoverable cleanup failure", async () => {
  api.single
    .mockResolvedValueOnce({ data: { avatar_path: "owner/old.webp" }, error: null })
    .mockResolvedValue({ data: { avatar_path: null }, error: null });
  api.remove.mockResolvedValue({ error: new Error("storage") });
  expect(await saveAvatar("owner", null)).toEqual({ pendingRemoval: "owner/old.webp" });
  expect(api.update).toHaveBeenCalledWith({ avatar_path: null });
  expect(api.upload).not.toHaveBeenCalled();
});
