import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PrivateGroupInvites } from "./PrivateGroupInvites";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
function show(owner: boolean) {
  const qc = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  qc.setQueryData(["group-invite-admin", "group"], owner);
  qc.setQueryData(["group-invitations", "group"], []);
  render(
    <QueryClientProvider client={qc}>
      <PrivateGroupInvites groupId="group" />
    </QueryClientProvider>,
  );
}
beforeEach(() => rpc.mockReset());
afterEach(cleanup);
it("does not let ordinary members generate private invitations", () => {
  show(false);
  expect(screen.queryByRole("button")).toBeNull();
  expect(rpc).not.toHaveBeenCalled();
});
it("only generates a secret link after the administrator asks for one", async () => {
  rpc.mockImplementation(async (name: string) =>
    name === "create_group_invitation"
      ? { data: { token: "a".repeat(64) }, error: null }
      : { data: [], error: null },
  );
  show(true);
  expect(rpc).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Crear invitación de un solo uso" }));
  await waitFor(() =>
    expect(
      (screen.getByLabelText("Enlace de invitación privada") as HTMLInputElement).value,
    ).toContain("/invitacion?codigo="),
  );
  expect(rpc).toHaveBeenCalledWith("create_group_invitation", { p_group: "group" });
});
