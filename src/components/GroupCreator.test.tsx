import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { GroupCreator } from "./GroupCreator";
afterEach(cleanup);
function show(value: { kind: string; display_name: string | null; is_self: boolean }) {
  const c = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, enabled: false } },
  });
  c.setQueryData(["group-creator", "group", "viewer"], value);
  render(
    <QueryClientProvider client={c}>
      <GroupCreator groupId="group" userId="viewer" />
    </QueryClientProvider>,
  );
}
it("shows creator attribution and identifies the caller", () => {
  show({ kind: "person", display_name: "Ana", is_self: true });
  expect(screen.getByText(/Creado por/)).toHaveTextContent("Creado por Ana (tú)");
});
it("does not invent a creator for automatically formed groups", () => {
  show({ kind: "automatic", display_name: null, is_self: false });
  expect(screen.getByText("Creado automáticamente por afin3")).toBeInTheDocument();
});
