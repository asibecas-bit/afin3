import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeleteGroupButton } from "./DeleteGroupButton";
const api = vi.hoisted(() => ({ rpc: vi.fn(), navigate: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: api.rpc } }));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => api.navigate,
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}));
function setup(allowed = true) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(["can-delete-group", "viewer", "group"], allowed);
  client.setQueryData(["groups"], [{ id: "group" }, { id: "other" }]);
  client.setQueryData(["interests"], [{ id: "topic" }, { id: "other-topic" }]);
  vi.spyOn(client, "invalidateQueries").mockResolvedValue();
  render(
    <QueryClientProvider client={client}>
      <DeleteGroupButton
        userId="viewer"
        groupId="group"
        interestId="topic"
        groupName="Rutas fotográficas"
      />
    </QueryClientProvider>,
  );
  return client;
}
beforeEach(() => {
  api.rpc.mockResolvedValue({ data: true, error: null });
  api.navigate.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
describe("delete group confirmation", () => {
  it("hides the delete action from non-creators", () => {
    setup(false);
    expect(screen.queryByRole("button", { name: "Eliminar grupo" })).not.toBeInTheDocument();
  });
  it("requires the exact name, then deletes and removes stale catalog entries", async () => {
    const client = setup();
    fireEvent.click(screen.getByRole("button", { name: "Eliminar grupo" }));
    expect(screen.getByText(/no se puede deshacer/)).toBeInTheDocument();
    const confirm = screen.getByRole("button", { name: "Eliminar definitivamente" });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Escribe el nombre del grupo para confirmar"), {
      target: { value: "wrong" },
    });
    expect(confirm).toBeDisabled();
    expect(api.rpc).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Escribe el nombre del grupo para confirmar"), {
      target: { value: "Rutas fotográficas" },
    });
    fireEvent.click(confirm);
    await waitFor(() => expect(api.navigate).toHaveBeenCalledWith({ to: "/grupos" }));
    expect(api.rpc).toHaveBeenCalledWith("delete_custom_group", {
      p_group_id: "group",
      p_confirmation: "Rutas fotográficas",
    });
    expect(client.getQueryData(["groups"])).toEqual([{ id: "other" }]);
    expect(client.getQueryData(["interests"])).toEqual([{ id: "other-topic" }]);
  });
  it("cancel closes the dialog without sending a delete request", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Eliminar grupo" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.rpc).not.toHaveBeenCalled();
  });
  it("keeps the group and dialog available after an unconfirmed deletion", async () => {
    api.rpc.mockResolvedValue({ data: null, error: { message: "network failure" } });
    const client = setup();
    fireEvent.click(screen.getByRole("button", { name: "Eliminar grupo" }));
    fireEvent.change(screen.getByLabelText("Escribe el nombre del grupo para confirmar"), {
      target: { value: "Rutas fotográficas" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Eliminar definitivamente" }));
    await screen.findByRole("alert");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(api.navigate).not.toHaveBeenCalled();
    expect(client.getQueryData(["groups"])).toEqual([{ id: "group" }, { id: "other" }]);
  });
});
