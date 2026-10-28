import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { LaunchPlanButton } from "./LaunchPlanSelector";
const api = vi.hoisted(() => ({
  rpc: vi.fn(),
  user: vi.fn(),
  navigate: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getUser: api.user }, rpc: api.rpc },
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => api.navigate }));
vi.mock("sonner", () => ({ toast: { success: api.success, error: api.error } }));
beforeEach(() => {
  api.user.mockResolvedValue({ data: { user: { id: "viewer" } } });
  api.rpc.mockResolvedValue({ data: "premium", error: null });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  vi.spyOn(client, "invalidateQueries").mockResolvedValue();
  render(
    <QueryClientProvider client={client}>
      <LaunchPlanButton planId="premium" />
    </QueryClientProvider>,
  );
  return client;
}
it("activates a free launch plan with no recipient, payment or billing arguments and updates the allowance", async () => {
  const client = setup();
  fireEvent.click(screen.getByRole("button", { name: "Elegir Premium gratis" }));
  await waitFor(() =>
    expect(api.rpc).toHaveBeenCalledWith("choose_free_launch_plan", { p_plan: "premium" }),
  );
  await waitFor(() =>
    expect(client.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["my-subscription", "viewer"],
    }),
  );
  expect(api.success).toHaveBeenCalledWith("Plan Premium activado sin coste.");
});
it("requires signing in before a plan can be changed", async () => {
  api.user.mockResolvedValue({ data: { user: null } });
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Elegir Premium gratis" }));
  await waitFor(() =>
    expect(api.navigate).toHaveBeenCalledWith({ to: "/auth", search: { redirect: "/planes" } }),
  );
  expect(api.rpc).not.toHaveBeenCalled();
});
it("does not show success when the server rejects a downgrade", async () => {
  api.rpc.mockResolvedValue({ error: { message: "AFIN_PLAN_TOO_SMALL" } });
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Elegir Premium gratis" }));
  await waitFor(() => expect(api.error).toHaveBeenCalled());
  expect(api.success).not.toHaveBeenCalled();
});
