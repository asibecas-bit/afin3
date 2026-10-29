import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UserSafetyMenu } from "./UserSafetyMenu";
const api = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: api.rpc } }));
function setup() {
  const c = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  c.setQueryData(["my-blocks", "viewer"], []);
  c.setQueryData(["shared-groups", "viewer"], [{ userId: "target" }]);
  vi.spyOn(c, "invalidateQueries").mockResolvedValue();
  render(
    <QueryClientProvider client={c}>
      <UserSafetyMenu
        userId="viewer"
        targetId="target"
        targetName="Ana"
        groupId="group"
        messageId="message"
      />
    </QueryClientProvider>,
  );
  return c;
}
async function menu() {
  fireEvent.pointerDown(screen.getByRole("button", { name: "Opciones de Ana" }), {
    button: 0,
    ctrlKey: false,
    pointerType: "mouse",
  });
  return await screen.findByRole("menu");
}
beforeEach(() => {
  vi.stubGlobal("PointerEvent", MouseEvent);
  api.rpc.mockResolvedValue({ data: true, error: null });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
describe("block and report controls", () => {
  it("explains personal blocking and requires confirmation before applying it", async () => {
    const c = setup();
    await menu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Bloquear usuario" }));
    await screen.findByRole("dialog");
    expect(api.rpc).not.toHaveBeenCalled();
    expect(screen.getByText(/puede seguir en los mismos grupos/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar bloqueo" }));
    await waitFor(() =>
      expect(api.rpc).toHaveBeenCalledWith("set_user_block", { p_target: "target", p_block: true }),
    );
    await waitFor(() => expect(c.getQueryData(["shared-groups", "viewer"])).toEqual([]));
  });
  it("submits a report with the canonical context and selected reason", async () => {
    api.rpc.mockResolvedValue({ data: "report-id", error: null });
    setup();
    await menu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Denunciar mensaje" }));
    await screen.findByRole("dialog");
    expect(screen.getByRole("button", { name: "Enviar denuncia" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Motivo"), { target: { value: "harassment" } });
    fireEvent.change(screen.getByLabelText("Detalles (opcional)"), {
      target: { value: "Conducta molesta" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar denuncia" }));
    await waitFor(() =>
      expect(api.rpc).toHaveBeenCalledWith("report_user", {
        p_group: "group",
        p_target: "target",
        p_message: "message",
        p_reason: "harassment",
        p_details: "Conducta molesta",
      }),
    );
  });
});
