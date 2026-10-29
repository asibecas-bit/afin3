import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ModerationCenter } from "@/routes/_authenticated/moderacion";
const api = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: api.rpc } }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => ({}),
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}));
function setup(allowed = true) {
  const c = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  c.setQueryData(["moderation-access", "viewer", "all"], allowed);
  c.setQueryData(["group-creator", "group", "viewer"], {
    kind: "automatic",
    display_name: null,
    is_self: false,
  });
  c.setQueryData(["moderation-reports", "viewer", "open"], {
    pages: [
      [
        {
          id: "report",
          target_id: "target",
          group_id: "group",
          message_id: "message",
          group_name: "Fotografía",
          target_name: "Ana",
          message_snapshot: "Mensaje denunciado",
          reason: "spam",
          details: "",
          status: "open",
          created_at: "2026-10-27T12:00:00Z",
        },
      ],
    ],
    pageParams: [0],
  });
  c.setQueryData(["moderation-bans", "viewer"], { pages: [[]], pageParams: [0] });
  vi.spyOn(c, "invalidateQueries").mockResolvedValue();
  render(
    <QueryClientProvider client={c}>
      <ModerationCenter userId="viewer" />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  api.rpc.mockResolvedValue({ data: true, error: null });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
describe("moderation review", () => {
  it("keeps the panel reserved to authorized moderators", () => {
    setup(false);
    expect(screen.getByText("Acceso reservado a moderación")).toBeInTheDocument();
    expect(screen.queryByText("Mensaje denunciado")).not.toBeInTheDocument();
  });
  it("requires a confirmation before redacting reported content", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Retirar mensaje" }));
    await screen.findByRole("dialog");
    expect(api.rpc).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Nota interna (opcional)"), {
      target: { value: "Revisión realizada" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar: Retirar mensaje" }));
    await waitFor(() =>
      expect(api.rpc).toHaveBeenCalledWith("review_safety_report", {
        p_report: "report",
        p_action: "remove_message",
        p_notes: "Revisión realizada",
      }),
    );
  });
  it("does not claim success when the server rejects a moderation action", async () => {
    api.rpc.mockResolvedValue({ data: null, error: { message: "AFIN_MODERATION_FORBIDDEN" } });
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar sin medidas" }));
    fireEvent.click(await screen.findByRole("button", { name: "Confirmar: Cerrar sin medidas" }));
    await screen.findByRole("alert");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
