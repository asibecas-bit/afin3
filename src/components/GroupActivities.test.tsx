import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GroupActivities } from "./GroupActivities";
const api = vi.hoisted(() => ({ insert: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ useLocation: () => "" }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ insert: api.insert }) },
}));
function setup() {
  const c = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  c.setQueryData(["my-blocks", "viewer"], []);
  c.setQueryData(["activities", "group"], { pages: [[]], pageParams: [0] });
  vi.spyOn(c, "invalidateQueries").mockResolvedValue();
  render(
    <QueryClientProvider client={c}>
      <GroupActivities userId="viewer" groupId="group" />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Proponer actividad" }));
}
function fill() {
  fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Paseo fotográfico" } });
  fireEvent.change(screen.getByLabelText("Fecha y hora (tu hora local)"), {
    target: { value: "2099-06-12T18:30" },
  });
  fireEvent.change(screen.getByLabelText("Lugar o enlace de encuentro"), {
    target: { value: "Plaza mayor" },
  });
}
beforeEach(() => {
  api.insert.mockResolvedValue({ error: null });
  vi.stubGlobal("crypto", { randomUUID: () => "00000000-0000-4000-8000-000000000999" });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
describe("activity proposals", () => {
  it("persists a future proposal for the current member and group", async () => {
    setup();
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Publicar y avisar al grupo" }));
    await waitFor(() => expect(api.insert).toHaveBeenCalled());
    expect(api.insert.mock.calls[0]![0]).toMatchObject({
      id: "00000000-0000-4000-8000-000000000999",
      group_id: "group",
      created_by: "viewer",
      title: "Paseo fotográfico",
      place: "Plaza mayor",
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
  it("rejects a past date before sending anything", async () => {
    setup();
    fill();
    fireEvent.change(screen.getByLabelText("Fecha y hora (tu hora local)"), {
      target: { value: "2000-01-01T12:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Publicar y avisar al grupo" }));
    await screen.findByRole("alert");
    expect(api.insert).not.toHaveBeenCalled();
  });
  it("keeps the proposal and request ID available after a network failure", async () => {
    api.insert.mockResolvedValueOnce({ error: { code: "network" } });
    setup();
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Publicar y avisar al grupo" }));
    await screen.findByRole("alert");
    expect(screen.getByLabelText("Título")).toHaveValue("Paseo fotográfico");
    fireEvent.click(screen.getByRole("button", { name: "Publicar y avisar al grupo" }));
    await waitFor(() => expect(api.insert).toHaveBeenCalledTimes(2));
    expect(api.insert.mock.calls[0]![0].id).toBe(api.insert.mock.calls[1]![0].id);
  });
});
