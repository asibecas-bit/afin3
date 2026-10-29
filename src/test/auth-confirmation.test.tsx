import type { ComponentType, ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Route } from "@/routes/auth";
const api = vi.hoisted(() => ({ signIn: vi.fn(), resend: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options, useSearch: () => ({ mode: "signin" }) }),
  useNavigate: () => vi.fn(),
  Link: ({ children, ...props }: { children: ReactNode }) => <a {...props}>{children}</a>,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signInWithPassword: api.signIn, resend: api.resend } },
}));
beforeEach(() => {
  vi.resetAllMocks();
  api.signIn.mockResolvedValue({ error: new Error("Email not confirmed") });
  api.resend.mockResolvedValue({ error: null });
});
afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});
function show() {
  const Page = (Route as unknown as { options: { component: ComponentType } }).options.component;
  render(<Page />);
}
it("explains unconfirmed email and only resends after the user requests it", async () => {
  show();
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "albert@afin3.com" } });
  fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "example-password" } });
  fireEvent.click(screen.getByRole("button", { name: /^Entrar$/ }));
  expect(await screen.findByRole("heading", { name: "Confirma tu correo" })).toBeInTheDocument();
  expect(api.resend).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Reenviar código" }));
  await waitFor(() =>
    expect(api.resend).toHaveBeenCalledWith({
      type: "signup",
      email: "albert@afin3.com",
      options: { emailRedirectTo: expect.stringMatching(/\/auth$/) },
    }),
  );
  expect(await screen.findByRole("status")).toHaveTextContent("Hemos solicitado un nuevo código");
});
it("shows invalid-link errors without exposing the raw callback fragment", async () => {
  window.history.replaceState(
    null,
    "",
    "/auth#error=access_denied&error_code=otp_expired&error_description=expired",
  );
  show();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "El enlace de confirmación es inválido o ha caducado",
  );
  expect(window.location.hash).toBe("");
  expect(api.resend).not.toHaveBeenCalled();
});
