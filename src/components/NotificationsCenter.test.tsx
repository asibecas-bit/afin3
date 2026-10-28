import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { notificationTitle } from "@/lib/notifications";
import { NotificationsCenter } from "@/routes/_authenticated/notificaciones";
const api = vi.hoisted(() => ({
  update: vi.fn(),
  delete: vi.fn(),
  eq: vi.fn(),
  is: vi.fn(),
  error: null as unknown,
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => ({}),
  Link: ({
    children,
    params,
    onClick,
    hash,
  }: {
    children: ReactNode;
    params: { groupId: string };
    onClick: () => void;
    hash?: string;
  }) => (
    <a href={`/grupos/${params.groupId}${hash ? "#" + hash : ""}`} onClick={onClick}>
      {children}
    </a>
  ),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ update: api.update, delete: api.delete }) },
}));
function setup(readAt: string | null = null) {
  const c = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  c.setQueryData(["notifications", "viewer"], {
    pages: [
      [
        {
          id: "notice",
          recipient_id: "viewer",
          group_id: "group",
          kind: "activity",
          event_id: "activity",
          created_at: "2026-10-27T12:00:00Z",
          read_at: readAt,
          groups: { name: "Fotografía" },
        },
      ],
    ],
    pageParams: [0],
  });
  vi.spyOn(c, "invalidateQueries").mockResolvedValue();
  render(
    <QueryClientProvider client={c}>
      <NotificationsCenter userId="viewer" />
    </QueryClientProvider>,
  );
  return c;
}
beforeEach(() => {
  const chain = {
    eq: api.eq,
    is: api.is,
    then: (resolve: (v: unknown) => unknown) => Promise.resolve({ error: api.error }).then(resolve),
  };
  api.eq.mockReturnValue(chain);
  api.is.mockReturnValue(chain);
  api.update.mockReturnValue(chain);
  api.delete.mockReturnValue(chain);
  api.error = null;
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
describe("notification inbox", () => {
  it("links an activity notice to its group and marks only the selected own notice", async () => {
    setup();
    expect(
      screen.getByRole("link", { name: "Nueva actividad propuesta en «Fotografía»" }),
    ).toHaveAttribute("href", "/grupos/group#activity-activity");
    fireEvent.click(screen.getByRole("button", { name: "Marcar como leída" }));
    await waitFor(() => expect(api.eq).toHaveBeenCalledWith("id", "notice"));
    expect(api.eq).toHaveBeenCalledWith("recipient_id", "viewer");
    expect(api.is).toHaveBeenCalledWith("read_at", null);
  });
  it("marks all own unread notices without specifying another recipient", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Marcar todas como leídas" }));
    await waitFor(() => expect(api.update).toHaveBeenCalled());
    expect(api.eq.mock.calls).toEqual([["recipient_id", "viewer"]]);
  });
});

it("labels catalog creation separately from membership availability", () => {
  expect(notificationTitle("group_created", "Fotografía")).toBe("Nuevo grupo: «Fotografía»");
  expect(notificationTitle("group_ready", "Fotografía")).toBe(
    "Tu grupo «Fotografía» ya está disponible",
  );
});

it.each([null, "2026-10-28T12:00:00Z"])(
  "deletes a read or unread notice and refreshes its counter (%s)",
  async (readAt) => {
    const c = setup(readAt);
    fireEvent.click(screen.getByRole("button", { name: /Borrar notificación:/ }));
    await waitFor(() => expect(api.delete).toHaveBeenCalledTimes(1));
    expect(api.eq.mock.calls).toEqual([
      ["id", "notice"],
      ["recipient_id", "viewer"],
    ]);
    await waitFor(() =>
      expect(screen.getByText("Todavía no tienes notificaciones")).toBeInTheDocument(),
    );
    expect(c.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["notifications-unread", "viewer"],
    });
  },
);
it("retains the notice and allows retry when deletion fails", async () => {
  api.error = new Error("offline");
  const c = setup();
  fireEvent.click(screen.getByRole("button", { name: /Borrar notificación:/ }));
  await waitFor(() => expect(api.delete).toHaveBeenCalledTimes(1));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: /Borrar notificación:/ })).toBeEnabled(),
  );
  expect(
    screen.getByRole("link", { name: "Nueva actividad propuesta en «Fotografía»" }),
  ).toBeInTheDocument();
  expect(c.invalidateQueries).not.toHaveBeenCalled();
});
