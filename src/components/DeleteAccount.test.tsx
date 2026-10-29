import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DeleteAccount } from "./DeleteAccount";
const api = vi.hoisted(() => ({
  invoke: vi.fn(),
  navigate: vi.fn(),
  signOut: vi.fn(),
  channels: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: api.invoke },
    auth: { signOut: api.signOut },
    removeAllChannels: api.channels,
  },
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => api.navigate }));
beforeEach(() => {
  api.invoke.mockResolvedValue({ data: { deleted: true }, error: null });
  api.signOut.mockResolvedValue({ error: null });
  api.channels.mockResolvedValue([]);
  api.navigate.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
function setup() {
  const c = new QueryClient();
  c.setQueryData(["private-data"], { name: "Ana" });
  render(
    <QueryClientProvider client={c}>
      <DeleteAccount />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Eliminar mi cuenta" }));
  return c;
}
it("requires acknowledgement and exact confirmation, then clears cached data only after confirmed deletion", async () => {
  const c = setup();
  const button = screen.getByRole("button", { name: "Eliminar definitivamente mi cuenta" });
  expect(button).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Escribe ELIMINAR MI CUENTA"), {
    target: { value: "ELIMINAR MI CUENTA" },
  });
  expect(button).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(button);
  await waitFor(() =>
    expect(api.invoke).toHaveBeenCalledWith("delete-account", {
      body: { confirmation: "ELIMINAR MI CUENTA", acknowledged: true },
    }),
  );
  await waitFor(() =>
    expect(api.navigate).toHaveBeenCalledWith({ to: "/cuenta-eliminada", replace: true }),
  );
  expect(c.getQueryData(["private-data"])).toBeUndefined();
});
it("keeps the account UI and offers reauthentication when the session is too old", async () => {
  api.invoke.mockResolvedValue({
    error: { context: { json: async () => ({ error: "AFIN_REAUTH_REQUIRED" }) } },
  });
  const c = setup();
  fireEvent.change(screen.getByLabelText("Escribe ELIMINAR MI CUENTA"), {
    target: { value: "ELIMINAR MI CUENTA" },
  });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Eliminar definitivamente mi cuenta" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("vuelve a iniciar sesión");
  expect(screen.getByRole("button", { name: "Volver a identificarme" })).toBeInTheDocument();
  expect(c.getQueryData(["private-data"])).toEqual({ name: "Ana" });
  expect(api.signOut).not.toHaveBeenCalled();
});
