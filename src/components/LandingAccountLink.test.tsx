import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LandingAccountLink } from "./LandingAccountLink";
const api = vi.hoisted(() => ({
  getUser: vi.fn(),
  subscribe: vi.fn(),
  unsubscribe: vi.fn(),
  single: vi.fn(),
  listener: null as null | ((event: string, session: { user: { id: string } } | null) => void),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: api.getUser, onAuthStateChange: api.subscribe },
    from: () => ({ select: () => ({ eq: () => ({ single: api.single }) }) }),
  },
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...props }: { to: string; children: ReactNode }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));
beforeEach(() => {
  api.getUser.mockResolvedValue({ data: { user: null } });
  api.single.mockResolvedValue({ data: { display_name: "Ana" }, error: null });
  api.subscribe.mockImplementation((listener: typeof api.listener) => {
    api.listener = listener;
    return { data: { subscription: { unsubscribe: api.unsubscribe } } };
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  api.listener = null;
});
function setup() {
  const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={c}>
      <LandingAccountLink />
    </QueryClientProvider>,
  );
}
it("shows Entrar and the sign-in destination without a session", async () => {
  setup();
  expect(await screen.findByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/auth");
  expect(api.single).not.toHaveBeenCalled();
});
it("shows the saved profile name and opens Mi cuenta for signed-in users", async () => {
  api.getUser.mockResolvedValue({ data: { user: { id: "user" } } });
  setup();
  expect(await screen.findByRole("link", { name: "Ana" })).toHaveAttribute("href", "/cuenta");
  expect(screen.queryByRole("link", { name: "Entrar" })).not.toBeInTheDocument();
});
it("does not let a late initial request overwrite sign-in and removes the name on sign-out", async () => {
  let resolve: (value: unknown) => void = () => {};
  api.getUser.mockImplementation(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  setup();
  act(() => api.listener?.("SIGNED_IN", { user: { id: "user" } }));
  expect(await screen.findByRole("link", { name: "Ana" })).toBeInTheDocument();
  await act(async () => {
    resolve({ data: { user: null } });
  });
  expect(screen.getByRole("link", { name: "Ana" })).toBeInTheDocument();
  act(() => api.listener?.("SIGNED_OUT", null));
  expect(await screen.findByRole("link", { name: "Entrar" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Ana" })).not.toBeInTheDocument();
});
