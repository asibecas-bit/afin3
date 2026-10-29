import { t, useLanguage } from "@/i18n";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
export const Route = createFileRoute("/recuperar")({
  ssr: false,
  head: () => ({
    meta: [
      {
        get title() {
          return t("Recuperar contraseña — afin3");
        },
      },
    ],
  }),
  component: RecoverPage,
});
function RecoverPage() {
  useLanguage();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(false);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin + "/restablecer",
      });
      if (error) throw error;
      setSent(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-4 py-10">
      <Link to="/">
        <Logo />
      </Link>
      <section className="sticker p-7">
        <h1 className="text-3xl font-extrabold">{t("Recupera tu contraseña")}</h1>
        {sent ? (
          <p role="status" className="mt-5">
            {t(
              "Si existe una cuenta con ese email, recibirás un enlace para cambiar la contraseña. Revisa también la carpeta de spam.",
            )}
          </p>
        ) : (
          <form onSubmit={submit} className="mt-5 grid gap-4">
            <Label htmlFor="recovery-email">{t("Email")}</Label>
            <Input
              id="recovery-email"
              autoComplete="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {error && (
              <p role="alert">{t("No se pudo procesar la solicitud. Inténtalo más tarde.")}</p>
            )}
            <Button type="submit" disabled={busy}>
              {busy ? t("Enviando…") : t("Enviar enlace")}
            </Button>
          </form>
        )}
        <Link to="/auth" className="mt-6 inline-block text-sm font-semibold underline">
          {t("Volver a entrar")}
        </Link>
      </section>
    </main>
  );
}
