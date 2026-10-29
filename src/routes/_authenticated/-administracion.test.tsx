import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { Administration } from "./administracion";
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => ({ useRouteContext: () => ({ user: { id: "admin" } }) }),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("shows Cocina and Emprendimiento forming and only shows empty groups when requested", async () => {
  const rows = [
    { id: "chess", name: "Ajedrez", state: "inactive", members: 0, interested: 0 },
    { id: "photo", name: "Fotografía", state: "inactive", members: 0, interested: 0 },
    {
      id: "cook",
      name: "Cocina",
      state: "forming",
      members: 0,
      interested: 2,
      participant_names: ["Albert", "Blanca"],
    },
    {
      id: "work",
      name: "Emprendimiento",
      state: "forming",
      members: 0,
      interested: 1,
      participant_names: ["Blanca"],
    },
  ].map((row) => ({ ...row, visibility: "public", created_at: "2026-10-29T12:00:00Z" }));
  rpc.mockImplementation(async (name: string, args: any) => ({
    error: null,
    data:
      name === "admin_access"
        ? true
        : name === "admin_groups_catalog"
          ? {
              items: rows.filter((row) => args.p_state === "all" || row.state !== "inactive"),
              total: args.p_state === "all" ? 4 : 2,
            }
          : { items: [], total: 0 },
  }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Administration />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Grupos y temas en formación" }));
  expect(await screen.findByText("Cocina")).toBeInTheDocument();
  expect(screen.getByText("Emprendimiento")).toBeInTheDocument();
  expect(screen.getByText("2 personas interesadas")).toBeInTheDocument();
  const cooks = screen.getByRole("list", { name: "Usuarios apuntados a Cocina" });
  expect(within(cooks).getByText("Albert")).toBeInTheDocument();
  expect(within(cooks).getByText("Blanca")).toBeInTheDocument();
  expect(
    within(screen.getByRole("list", { name: "Usuarios apuntados a Emprendimiento" })).getByText(
      "Blanca",
    ),
  ).toBeInTheDocument();
  expect(screen.getByText("1 persona interesada")).toBeInTheDocument();
  expect(screen.queryByText("Ajedrez")).not.toBeInTheDocument();
  expect(screen.queryByText("Fotografía")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Estado del grupo"), { target: { value: "all" } });
  expect(await screen.findByText("Ajedrez")).toBeInTheDocument();
  expect(screen.getAllByText("Grupo inactivo")).toHaveLength(3); // two rows plus filter option
  expect(screen.getAllByText("0 miembros")).toHaveLength(2);
  expect(screen.getAllByText("Sin usuarios apuntados")).toHaveLength(2);
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith("admin_groups_catalog", {
      p_search: "",
      p_offset: 0,
      p_state: "all",
    }),
  );
  client.clear();
});
it("shows three signups for both users with different active/forming breakdowns", async () => {
  rpc.mockImplementation(async (name: string) => ({
    error: null,
    data:
      name === "admin_access"
        ? true
        : {
            items: [
              {
                id: "albert",
                display_name: "Albert",
                groups: 3,
                groups_active: 1,
                groups_forming: 2,
                created_at: "2026-10-29T12:00:00Z",
              },
              {
                id: "blanca",
                display_name: "Blanca",
                groups: 3,
                groups_active: 0,
                groups_forming: 3,
                created_at: "2026-10-29T12:00:00Z",
              },
            ],
            total: 2,
          },
  }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Administration />
    </QueryClientProvider>,
  );
  const albert = (await screen.findByText("Albert")).closest("tr")!;
  const blanca = screen.getByText("Blanca").closest("tr")!;
  expect(screen.getByRole("columnheader", { name: "Grupos apuntados" })).toBeInTheDocument();
  expect(within(albert).getByText("3")).toBeInTheDocument();
  expect(within(albert).getByText("Activos: 1 · En formación: 2")).toBeInTheDocument();
  expect(within(blanca).getByText("3")).toBeInTheDocument();
  expect(within(blanca).getByText("Activos: 0 · En formación: 3")).toBeInTheDocument();
  client.clear();
});
