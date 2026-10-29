import { useState } from "react";
import { useNavigate, Link } from "@tanstack/react-router";
import { z } from "zod";
import { t, useLanguage } from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { safeAuthRedirect } from "@/lib/auth-redirect";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
export function ConfirmEmail({
  initialEmail = "",
  redirectTo,
}: {
  initialEmail?: string;
  redirectTo?: string;
}) {
  useLanguage();
  const navigate = useNavigate();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const validEmail = z.string().email().safeParse(email.trim()).success;
  async function verify(event: React.FormEvent) {
    event.preventDefault();
    if (busy || resending || !validEmail || !/^\d{8}$/.test(code)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code,
        type: "email",
      });
      if (result.error || !result.data.session) throw result.error ?? new Error("Missing session");
      const destination = safeAuthRedirect(
        redirectTo ?? sessionStorage.getItem("afin-after-login") ?? "/cuenta",
      );
      sessionStorage.removeItem("afin-after-login");
      setCode("");
      await navigate({ href: destination, replace: true });
    } catch {
      setError(
        t(
          "No se pudo confirmar el código. Comprueba que sea el del último correo y que no haya caducado.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  async function resend() {
    if (busy || resending || !validEmail) return;
    setResending(true);
    setError("");
    setNotice("");
    try {
      const result = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin + "/auth" },
      });
      if (result.error) throw result.error;
      setCode("");
      setNotice(
        t("Hemos solicitado un nuevo código. Revisa tu correo y usa solo el más reciente."),
      );
    } catch {
      setError(t("No se pudo reenviar la confirmación. Espera un minuto y vuelve a intentarlo."));
    } finally {
      setResending(false);
    }
  }
  return (
    <div>
      <h1 className="text-3xl font-extrabold">{t("Confirma tu correo")}</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        {t(
          "Introduce el código de ocho cifras del último correo de afin3. No necesitas abrir un enlace de confirmación.",
        )}
      </p>
      <form className="mt-5 grid gap-4" onSubmit={verify}>
        <div className="grid gap-2">
          <Label htmlFor="confirm-email">{t("Email")}</Label>
          <Input
            id="confirm-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            disabled={busy || resending}
            onChange={(e) => {
              setEmail(e.target.value);
              setCode("");
              setError("");
            }}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="confirm-code">{t("Código de confirmación")}</Label>
          <Input
            id="confirm-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{8}"
            maxLength={8}
            required
            value={code}
            disabled={busy || resending}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, "").slice(0, 8));
              setError("");
            }}
            placeholder="00000000"
            className="text-center text-2xl tracking-[0.35em]"
          />
        </div>
        <Button type="submit" disabled={busy || resending || !validEmail || !/^\d{8}$/.test(code)}>
          {busy ? t("Confirmando…") : t("Confirmar correo")}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy || resending || !validEmail}
          onClick={resend}
        >
          {resending ? t("Enviando…") : t("Reenviar código")}
        </Button>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-3 text-sm">
          {notice}
        </p>
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        {t(
          "Si aún tienes un correo antiguo que solo contiene un enlace, pulsa «Reenviar código». No compartas el código con nadie.",
        )}
      </p>
      <Link
        to="/auth"
        search={{ mode: "signin" }}
        className="mt-5 inline-block text-sm font-semibold underline"
      >
        {t("Volver a entrar")}
      </Link>
    </div>
  );
}
