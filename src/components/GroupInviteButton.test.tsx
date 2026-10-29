import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GroupInviteButton } from "./GroupInviteButton";

const groupId = "00000000-0000-0000-0000-000000000123";
const expectedUrl = `${window.location.origin}/grupos/${groupId}`;
function open() {
  render(<GroupInviteButton groupId={groupId} groupName="Senderismo" />);
  fireEvent.click(screen.getByRole("button", { name: "Invitar" }));
}
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState({}, "", "/");
});

describe("group invitation sharing", () => {
  it("copies a stable interest invitation before a group exists", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    render(<GroupInviteButton interestId={groupId} groupName="Fotografía" />);
    fireEvent.click(screen.getByRole("button", { name: "Invitar" }));
    fireEvent.click(screen.getByRole("button", { name: "Copiar enlace" }));
    await screen.findByRole("button", { name: "Enlace copiado" });
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/intereses/${groupId}`);
  });
  it("copies a plain group link without the current auth query or hash", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    window.history.replaceState({}, "", "/auth?redirect=%2Fcuenta#access_token=never-share-this");
    open();
    expect(screen.getByRole("textbox", { name: "Enlace del grupo" })).toHaveValue(expectedUrl);
    fireEvent.click(screen.getByRole("button", { name: "Copiar enlace" }));
    await screen.findByRole("button", { name: "Enlace copiado" });
    expect(writeText).toHaveBeenCalledWith(expectedUrl);
    expect(screen.getByText(/no añade a nadie automáticamente/)).toBeInTheDocument();
  });
  it("offers a selectable URL if the clipboard is blocked", async () => {
    vi.stubGlobal("navigator", {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
    });
    open();
    fireEvent.click(screen.getByRole("button", { name: "Copiar enlace" }));
    await screen.findByText(/No se pudo copiar automáticamente/);
    expect(screen.queryByRole("button", { name: "Enlace copiado" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Enlace del grupo" })).toHaveFocus();
  });
  it("shares the invitation through the device and treats cancellation as intentional", async () => {
    const share = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error("cancelled"), { name: "AbortError" }));
    const writeText = vi.fn();
    vi.stubGlobal("navigator", { share, clipboard: { writeText } });
    open();
    fireEvent.click(screen.getByRole("button", { name: "Compartir" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Compartir" })).toBeEnabled());
    expect(share).toHaveBeenCalledWith({
      title: "Senderismo — afin3",
      text: "¡Únete al grupo Senderismo en afin3!",
      url: expectedUrl,
    });
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
  it("explains a sharing failure and keeps copying available", async () => {
    vi.stubGlobal("navigator", {
      share: vi.fn().mockRejectedValue(new Error("unavailable")),
      clipboard: { writeText: vi.fn() },
    });
    open();
    fireEvent.click(screen.getByRole("button", { name: "Compartir" }));
    await screen.findByText(/No se pudo abrir el menú para compartir/);
    expect(screen.getByRole("button", { name: "Copiar enlace" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
