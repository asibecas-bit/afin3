import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GroupPolls, PollCard } from "./GroupPolls";
import type { GroupPoll } from "@/lib/polls";
const api = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: api.rpc } }));
const poll: GroupPoll = {
  id: "poll",
  question: "¿Cuándo quedamos?",
  created_at: "2026-10-27T12:00:00Z",
  closed_at: null,
  can_close: true,
  my_vote: 1,
  options: [
    { label: "Sábado", votes: 1 },
    { label: "Domingo", votes: 0 },
  ],
};
beforeEach(() => {
  api.rpc.mockResolvedValue({ data: null, error: null });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("changes or withdraws only the caller vote through the guarded API", async () => {
  const refresh = vi.fn().mockResolvedValue(undefined);
  render(<PollCard poll={poll} refresh={refresh} />);
  fireEvent.click(screen.getByRole("button", { name: "Domingo" }));
  await waitFor(() =>
    expect(api.rpc).toHaveBeenCalledWith("vote_group_poll", { p_poll: "poll", p_option: 2 }),
  );
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Retirar mi voto" })).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Retirar mi voto" }));
  await waitFor(() =>
    expect(api.rpc).toHaveBeenCalledWith("vote_group_poll", { p_poll: "poll", p_option: null }),
  );
});
it("requires confirmation to close and disables voting on closed polls", async () => {
  const refresh = vi.fn().mockResolvedValue(undefined);
  const { rerender } = render(<PollCard poll={poll} refresh={refresh} />);
  fireEvent.click(screen.getByRole("button", { name: "Cerrar encuesta" }));
  expect(api.rpc).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Confirmar cierre" }));
  await waitFor(() => expect(api.rpc).toHaveBeenCalledWith("close_group_poll", { p_poll: "poll" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  rerender(<PollCard poll={{ ...poll, closed_at: "2026-10-27T13:00:00Z" }} refresh={refresh} />);
  expect(screen.getByRole("button", { name: "Domingo" })).toBeDisabled();
});
it("creates a question with validated options and keeps errors visible", async () => {
  const c = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  c.setQueryData(["group-polls", "group", "viewer"], { pages: [[]], pageParams: [0] });
  vi.spyOn(c, "invalidateQueries").mockResolvedValue();
  render(
    <QueryClientProvider client={c}>
      <GroupPolls groupId="group" userId="viewer" />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Crear encuesta" }));
  fireEvent.change(screen.getByLabelText("Pregunta"), { target: { value: "¿Qué hacemos?" } });
  fireEvent.change(screen.getByLabelText("Opción 1"), { target: { value: "Cine" } });
  fireEvent.change(screen.getByLabelText("Opción 2"), { target: { value: "cine" } });
  fireEvent.click(screen.getByRole("button", { name: "Publicar encuesta y avisar" }));
  expect(screen.getByRole("alert")).toHaveTextContent("opciones distintas");
  expect(api.rpc).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Opción 2"), { target: { value: "Senderismo" } });
  api.rpc.mockResolvedValue({ error: { message: "offline" } });
  fireEvent.click(screen.getByRole("button", { name: "Publicar encuesta y avisar" }));
  await waitFor(() =>
    expect(api.rpc).toHaveBeenCalledWith(
      "create_group_poll",
      expect.objectContaining({
        p_group: "group",
        p_question: "¿Qué hacemos?",
        p_options: ["Cine", "Senderismo"],
      }),
    ),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo confirmar");
  expect(screen.getByLabelText("Pregunta")).toHaveValue("¿Qué hacemos?");
});
