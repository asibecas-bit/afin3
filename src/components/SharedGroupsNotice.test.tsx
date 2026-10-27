import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SharedGroupsNotice } from "./SharedGroupsNotice";
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, params }: { children: ReactNode; params: { groupId: string } }) => (
    <a href={`/grupos/${params.groupId}`}>{children}</a>
  ),
}));
function setup(groupId?: string, empty = false) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(
    ["shared-groups", "me"],
    empty
      ? []
      : [
          {
            userId: "ana",
            displayName: "Ana",
            groups: [
              { id: "a", name: "Fotografía" },
              { id: "b", name: "Senderismo" },
            ],
          },
          {
            userId: "bob",
            displayName: "Bob",
            groups: [
              { id: "c", name: "Ajedrez" },
              { id: "d", name: "Cocina" },
            ],
          },
        ],
  );
  render(
    <QueryClientProvider client={client}>
      <SharedGroupsNotice userId="me" {...(groupId ? { groupId } : {})} />
    </QueryClientProvider>,
  );
}
afterEach(cleanup);
describe("shared groups panel", () => {
  it("shows a notice with the people and links to all groups shared with them", () => {
    setup();
    expect(screen.getByText("Compartes más de un grupo con 2 personas.")).toBeInTheDocument();
    fireEvent.click(screen.getAllByText("Ver los grupos que compartís")[0]!);
    expect(screen.getByRole("link", { name: "Fotografía" })).toHaveAttribute("href", "/grupos/a");
    expect(screen.getByRole("link", { name: "Senderismo" })).toHaveAttribute("href", "/grupos/b");
  });
  it("limits a group notice to its members and links only to the other shared groups", () => {
    setup("a");
    expect(screen.getByText("Ana")).toBeInTheDocument();
    expect(screen.queryByText("Bob")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Ver los otros grupos que compartís"));
    expect(screen.queryByRole("link", { name: "Fotografía" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Senderismo" })).toHaveAttribute("href", "/grupos/b");
  });
  it("does not show a notice when there are no repeated memberships", () => {
    setup(undefined, true);
    expect(
      screen.queryByRole("region", { name: "Personas con grupos en común" }),
    ).not.toBeInTheDocument();
  });
});
