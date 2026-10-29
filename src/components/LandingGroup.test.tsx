import { act, cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { LandingGroup } from "./LandingGroup";
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, params, ...props }: any) => (
    <a {...props} href={`/grupos/${params.groupId}`}>
      {children}
    </a>
  ),
}));
const groups = [
  { id: "photo", name: "Fotografía", emoji: "📷", slug: "fotografia", created_at: "2026-10-29" },
  { id: "chess", name: "Ajedrez", emoji: "♟", slug: "ajedrez", created_at: "2026-10-28" },
];
function setup(data = groups) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(["landing-groups"], data);
  render(
    <QueryClientProvider client={client}>
      <LandingGroup />
    </QueryClientProvider>,
  );
  return client;
}
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
it("starts with latest, rotates and prioritizes a newly fetched group", () => {
  vi.useFakeTimers();
  const client = setup();
  expect(screen.getByRole("link")).toHaveAttribute("href", "/grupos/photo");
  expect(screen.getByText("Último grupo creado")).toBeInTheDocument();
  act(() => vi.advanceTimersByTime(6000));
  expect(screen.getByRole("link")).toHaveAttribute("href", "/grupos/chess");
  act(() => {
    client.setQueryData(
      ["landing-groups"],
      [{ ...groups[0], id: "new", name: "Nuevo grupo", slug: "grupo-nuevo" }, ...groups],
    );
    vi.advanceTimersByTime(1);
  });
  expect(screen.getByText("Nuevo grupo")).toBeInTheDocument();
  act(() => vi.advanceTimersByTime(6000));
  expect(screen.getByRole("link")).toHaveAttribute("href", "/grupos/photo");
});
it("does not invent groups when the catalog is empty", () => {
  setup([]);
  expect(screen.queryByRole("link")).toBeNull();
});
it("keeps a single group visible and cleans up its timers", () => {
  vi.useFakeTimers();
  setup(groups.slice(0, 1));
  act(() => vi.advanceTimersByTime(20000));
  expect(screen.getByRole("link")).toHaveAttribute("href", "/grupos/photo");
  cleanup();
  expect(vi.getTimerCount()).toBeLessThanOrEqual(2);
});
