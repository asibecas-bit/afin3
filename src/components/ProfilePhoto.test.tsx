import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ProfilePhoto } from "./ProfilePhoto";
const api = vi.hoisted(() => ({ save: vi.fn(), single: vi.fn(), validate: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: () => ({ eq: () => ({ single: api.single }) }) }) },
}));
vi.mock("@/lib/avatar", () => ({
  saveAvatar: api.save,
  validateAvatar: api.validate,
  cleanupAvatarFile: vi.fn(),
}));
vi.mock("./Avatar", () => ({ PersonAvatar: () => <span>Avatar</span> }));
function show(path: string | null = null) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  qc.setQueryData(["profile-photo", "me"], { avatar_path: path });
  render(
    <QueryClientProvider client={qc}>
      <ProfilePhoto userId="me" name="Ana" />
    </QueryClientProvider>,
  );
  return qc;
}
beforeEach(() => {
  vi.resetAllMocks();
  api.save.mockResolvedValue({ pendingRemoval: null });
  api.single.mockResolvedValue({ data: { avatar_path: "me/photo.webp" }, error: null });
});
afterEach(cleanup);
it("uploads the chosen file, refreshes the avatar and allows removing it", async () => {
  const qc = show();
  const invalidate = vi.spyOn(qc, "invalidateQueries");
  const file = new File(["image"], "me.jpg", { type: "image/jpeg" });
  fireEvent.change(screen.getByLabelText("Seleccionar foto de perfil"), {
    target: { files: [file] },
  });
  await waitFor(() => expect(api.save).toHaveBeenCalledWith("me", file));
  await screen.findByRole("button", { name: "Cambiar foto" });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["person-avatar", "me"] });
  fireEvent.click(screen.getByRole("button", { name: "Quitar foto" }));
  await waitFor(() => expect(api.save).toHaveBeenCalledWith("me", null));
});
it("retains controls and explains invalid files and failed saves", async () => {
  show("me/photo.webp");
  api.validate.mockImplementationOnce(() => {
    throw new Error("Elige una imagen JPG, PNG o WebP.");
  });
  fireEvent.change(screen.getByLabelText("Seleccionar foto de perfil"), {
    target: { files: [new File(["x"], "x.svg", { type: "image/svg+xml" })] },
  });
  expect(screen.getByRole("alert")).toHaveTextContent("Elige una imagen JPG");
  expect(api.save).not.toHaveBeenCalled();
  api.save.mockRejectedValue(new Error("network"));
  fireEvent.click(screen.getByRole("button", { name: "Quitar foto" }));
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent("No se pudo guardar la foto"),
  );
  expect(screen.getByRole("button", { name: "Quitar foto" })).toBeEnabled();
});
