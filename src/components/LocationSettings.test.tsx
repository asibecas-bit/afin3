import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocationSettings } from "./LocationSettings";
const api = vi.hoisted(() => ({ upsert: vi.fn(), remove: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ upsert: api.upsert, delete: api.remove }) },
}));
function setup(saved: object | null = null) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData(["my-location", "viewer"], saved);
  // Keep this component test focused on persisted payloads; real refetch is covered by SQL integration tests.
  vi.spyOn(client, "invalidateQueries").mockResolvedValue();
  render(
    <QueryClientProvider client={client}>
      <LocationSettings userId="viewer" />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  api.upsert.mockReturnValue({ select: () => ({ single: async () => ({ error: null }) }) });
  api.remove.mockReturnValue({ eq: async () => ({ error: null }) });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
describe("location settings", () => {
  it("saves the entered municipality for the signed-in user", async () => {
    setup();
    fireEvent.change(screen.getByLabelText("Provincia o región"), {
      target: { value: "Barcelona" },
    });
    fireEvent.change(screen.getByLabelText("Ciudad o municipio"), {
      target: { value: " Castelldefels " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Guardar preferencias" }));
    await waitFor(() =>
      expect(api.upsert).toHaveBeenCalledWith(
        {
          user_id: "viewer",
          participation: "local",
          country_code: "ES",
          region: "Barcelona",
          city: "Castelldefels",
        },
        { onConflict: "user_id" },
      ),
    );
  });
  it("online-only removes geographic fields from the payload", async () => {
    setup({
      user_id: "viewer",
      participation: "both",
      country_code: "ES",
      region: "Barcelona",
      city: "Castelldefels",
    });
    fireEvent.change(screen.getByLabelText("¿Cómo quieres participar?"), {
      target: { value: "online" },
    });
    expect(screen.queryByLabelText("Ciudad o municipio")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Guardar preferencias" }));
    await waitFor(() =>
      expect(api.upsert).toHaveBeenCalledWith(
        {
          user_id: "viewer",
          participation: "online",
          country_code: null,
          region: null,
          city: null,
        },
        { onConflict: "user_id" },
      ),
    );
  });
  it("allows removing saved preferences and reports failures without clearing inputs", async () => {
    setup({
      user_id: "viewer",
      participation: "local",
      country_code: "ES",
      region: "Barcelona",
      city: "Castelldefels",
    });
    api.remove.mockReturnValue({ eq: async () => ({ error: new Error("unavailable") }) });
    fireEvent.click(screen.getByRole("button", { name: "Eliminar ubicación y preferencias" }));
    await screen.findByRole("alert");
    expect(screen.getByLabelText("Ciudad o municipio")).toHaveValue("Castelldefels");
    expect(api.remove).toHaveBeenCalledOnce();
  });
});
