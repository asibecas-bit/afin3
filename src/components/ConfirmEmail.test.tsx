import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ConfirmEmail } from "./ConfirmEmail";
const api = vi.hoisted(() => ({ verify: vi.fn(), resend: vi.fn(), navigate: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => api.navigate,
  Link: ({ children }: any) => <a>{children}</a>,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { verifyOtp: api.verify, resend: api.resend } },
}));
beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  api.verify.mockResolvedValue({ data: { session: { access_token: "test-only" } }, error: null });
  api.resend.mockResolvedValue({ error: null });
});
afterEach(cleanup);
it("verifies the inbox code before navigating to the stored invitation", async () => {
  sessionStorage.setItem("afin-after-login", "/invitacion?codigo=invite");
  render(<ConfirmEmail initialEmail="albert@afin3.com" />);
  expect(api.verify).not.toHaveBeenCalled();
  expect(api.resend).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Código de confirmación"), {
    target: { value: "12345678" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Confirmar correo" }));
  await waitFor(() =>
    expect(api.verify).toHaveBeenCalledWith({
      email: "albert@afin3.com",
      token: "12345678",
      type: "email",
    }),
  );
  await waitFor(() =>
    expect(api.navigate).toHaveBeenCalledWith({ href: "/invitacion?codigo=invite", replace: true }),
  );
  expect(sessionStorage.getItem("afin-after-login")).toBeNull();
});
it("keeps the user on the form when a code is invalid and never verifies a partial code", async () => {
  api.verify.mockResolvedValue({ data: { session: null }, error: new Error("expired") });
  render(<ConfirmEmail initialEmail="albert@afin3.com" />);
  fireEvent.change(screen.getByLabelText("Código de confirmación"), { target: { value: "123" } });
  expect(screen.getByRole("button", { name: "Confirmar correo" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Código de confirmación"), {
    target: { value: "12345678" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Confirmar correo" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo confirmar el código");
  expect(api.navigate).not.toHaveBeenCalled();
});
it("resends only on request without creating another account", async () => {
  render(<ConfirmEmail initialEmail="albert@afin3.com" />);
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
it("rejects external destinations after verification", async () => {
  render(<ConfirmEmail initialEmail="albert@afin3.com" redirectTo="https://outside.invalid" />);
  fireEvent.change(screen.getByLabelText("Código de confirmación"), {
    target: { value: "12345678" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Confirmar correo" }));
  await waitFor(() =>
    expect(api.navigate).toHaveBeenCalledWith({ href: "/descubrir", replace: true }),
  );
});
