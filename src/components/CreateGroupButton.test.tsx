import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreateGroupButton } from "./CreateGroupButton";
const api = vi.hoisted(() => ({ rpc: vi.fn(), navigate: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: api.rpc } }));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => api.navigate,
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}));
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData(["my-location", "viewer"], null);
  client.setQueryData(["my-subscription", "viewer"], { plan: "free", status: "active" });
  client.setQueryData(["my-reactions", "viewer"], []);
  vi.spyOn(client, "invalidateQueries").mockResolvedValue();
  render(
    <QueryClientProvider client={client}>
      <CreateGroupButton userId="viewer" />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Crear grupo" }));
}
function fill() {
  fireEvent.change(screen.getByLabelText("Nombre del grupo"), {
    target: { value: " Rutas fotográficas " },
  });
  fireEvent.change(screen.getByLabelText("¿De qué trata?"), {
    target: { value: "Paseos para fotografiar el atardecer." },
  });
  fireEvent.change(screen.getByLabelText("Categoría"), { target: { value: "Fotografía" } });
}
beforeEach(() => {
  vi.stubGlobal("crypto", { randomUUID: () => "00000000-0000-4000-8000-000000000901" });
  api.rpc.mockResolvedValue({ data: "group-id", error: null });
  api.navigate.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
describe("custom group form", () => {
  it("creates an arbitrary online group and opens its chat", async () => {
    setup();
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Crear y abrir grupo" }));
    await waitFor(() =>
      expect(api.navigate).toHaveBeenCalledWith({
        to: "/grupos/$groupId",
        params: { groupId: "group-id" },
      }),
    );
    expect(api.rpc).toHaveBeenCalledWith("create_group_with_options", {
      p_request_id: "00000000-0000-4000-8000-000000000901",
      p_visibility: "public",
      p_icon_path: null,
      p_name: "Rutas fotográficas",
      p_description: "Paseos para fotografiar el atardecer.",
      p_category: "Fotografía",
      p_mode: "online",
      p_country_code: null,
      p_region: null,
      p_city: null,
    });
  });
  it("shows the plan error and retries with the same request ID", async () => {
    api.rpc.mockResolvedValueOnce({ data: null, error: { message: "AFIN_GROUP_LIMIT" } });
    setup();
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Crear y abrir grupo" }));
    await screen.findByRole("alert");
    expect(screen.getByRole("alert")).toHaveTextContent("Has alcanzado el límite");
    expect(screen.getByLabelText("Nombre del grupo")).toHaveValue(" Rutas fotográficas ");
    fireEvent.click(screen.getByRole("button", { name: "Crear y abrir grupo" }));
    await waitFor(() => expect(api.rpc).toHaveBeenCalledTimes(2));
    expect(api.rpc.mock.calls[0]![1].p_request_id).toBe(api.rpc.mock.calls[1]![1].p_request_id);
  });
  it("requires a valid location for a presencial group", async () => {
    setup();
    fill();
    fireEvent.change(screen.getByLabelText("Modalidad"), { target: { value: "local" } });
    fireEvent.submit(screen.getByRole("button", { name: "Crear y abrir grupo" }).closest("form")!);
    await screen.findByRole("alert");
    expect(api.rpc).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Provincia o región del grupo"), {
      target: { value: "Barcelona" },
    });
    fireEvent.change(screen.getByLabelText("Ciudad o municipio del grupo"), {
      target: { value: "Castelldefels" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Crear y abrir grupo" }));
    await waitFor(() => expect(api.rpc).toHaveBeenCalled());
    expect(api.rpc.mock.calls[0]![1]).toMatchObject({
      p_mode: "local",
      p_city: "Castelldefels",
      p_region: "Barcelona",
      p_country_code: "ES",
    });
  });
});

describe("request IDs in HTTP previews", () => {
  it("uses secure random bytes when randomUUID is unavailable", async () => {
    vi.stubGlobal("crypto", { getRandomValues: (bytes: Uint8Array) => bytes.fill(17) });
    const { newGroupRequestId } = await import("@/lib/custom-groups");
    expect(newGroupRequestId()).toBe("11111111-1111-4111-9111-111111111111");
  });
});

it("sends private visibility to the protected creation RPC", async () => {
  setup();
  fill();
  fireEvent.change(screen.getByLabelText("Visibilidad del grupo"), {
    target: { value: "private" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Crear y abrir grupo" }));
  await waitFor(() =>
    expect(api.rpc).toHaveBeenCalledWith(
      "create_group_with_options",
      expect.objectContaining({ p_visibility: "private", p_icon_path: null }),
    ),
  );
});
