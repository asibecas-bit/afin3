import { ConfirmEmail } from "@/components/ConfirmEmail";
import { safeAuthRedirect as safeRedirect } from "@/lib/auth-redirect";
import { t, useLanguage } from "@/i18n";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/Logo";
const searchSchema = z.object({
  redirect: z.string().optional(),
  mode: z.enum(["signup", "signin"]).optional(),
});
export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: searchSchema,
  beforeLoad: async ({ search }) => {
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      const stored = sessionStorage.getItem("afin-after-login") ?? undefined;
      sessionStorage.removeItem("afin-after-login");
      throw redirect({ href: safeRedirect(search.redirect ?? stored) });
    }
  },
  head: () => ({
    meta: [
      {
        get title() {
          return t("Entrar — afin3");
        },
      },
      {
        name: "description",
        content: t("Crea tu cuenta o entra en afin3 para encontrar tu gente."),
      },
      { property: "og:title", content: t("Entrar — afin3") },
      { property: "og:description", content: t("Crea tu cuenta o entra en afin3.") },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});
function AuthPage() {
  useLanguage();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">(search.mode ?? "signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);
  const [confirmationProblem, setConfirmationProblem] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState("");
  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    if (fragment.has("error") || query.has("error")) {
      setMode("signin");
      setConfirmationProblem(true);
      const url = new URL(window.location.href);
      url.hash = "";
      url.searchParams.delete("error");
      url.searchParams.delete("error_code");
      url.searchParams.delete("error_description");
      window.history.replaceState(null, "", url.pathname + url.search);
    }
  }, []);
  async function resendConfirmation() {
    if (resending || !z.string().email().safeParse(email.trim()).success) return;
    setResending(true);
    setResendNotice("");
    try {
      const result = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin + "/auth" },
      });
      if (result.error) throw result.error;
      setResendNotice(
        t(
          "Hemos solicitado otro correo de confirmación. Abre solo el más reciente y revisa también la carpeta de correo no deseado.",
        ),
      );
      setCheckEmail(true);
    } catch {
      setResendNotice(
        t("No se pudo reenviar la confirmación. Espera un minuto y vuelve a intentarlo."),
      );
    } finally {
      setResending(false);
    }
  }
  const target = safeRedirect(search.redirect);
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "signup" && !adultConfirmed) {
      toast.error(t("Debes confirmar que tienes 18 años o más."));
      return;
    }
    setLoading(true);
    try {
      if (mode === "signup") {
        sessionStorage.setItem("afin-after-login", target);
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin + "/auth",
            data: { display_name: name.trim() },
          },
        });
        if (error) throw error;
        if (!data.session) setCheckEmail(true);
        else navigate({ href: target });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ href: target });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("Algo ha fallado");
      if (msg.includes("Email not confirmed")) {
        setCheckEmail(true);
        setConfirmationProblem(true);
      } else toast.error(msg.includes("Invalid login") ? t("Email o contraseña incorrectos") : msg);
    } finally {
      setLoading(false);
    }
  }
  async function oauth() {
    if (loading) return;
    if (!adultConfirmed) {
      toast.error(t("Debes confirmar que tienes 18 años o más."));
      return;
    }
    setLoading(true);
    try {
      sessionStorage.setItem("afin-after-login", target);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin + "/auth",
        },
      });
      if (error) throw error;
    } catch {
      toast.error(t("No se pudo iniciar sesión con Google. Inténtalo de nuevo."));
      setLoading(false);
    }
  }
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <Link to="/" className="mb-8">
        <Logo />
      </Link>
      <div className="sticker-lg w-full max-w-md animate-pop-in p-7">
        {checkEmail ? (
          <ConfirmEmail initialEmail={email} redirectTo={target} />
        ) : (
          <>
            <h1 className="text-3xl font-extrabold">
              {mode === "signup" ? t("Únete a afin3") : t("Hola de nuevo")}
            </h1>
            {mode === "signup" && (
              <p className="mt-3 text-sm text-muted-foreground">
                {t(
                  "Usamos tu correo y nombre para crear la cuenta y tus intereses para formar grupos. Consulta el",
                )}{" "}
                <Link className="underline" to="/privacidad">
                  {t("borrador de privacidad")}
                </Link>{" "}
                {t("y las")}{" "}
                <Link className="underline" to="/normas">
                  {t("normas de convivencia")}
                </Link>
                {t(
                  ". La información del responsable está pendiente de completar antes de abrir la beta al público.",
                )}
              </p>
            )}
            <p className="mt-2 text-muted-foreground">
              {mode === "signup"
                ? t("Crea tu cuenta y empieza a encontrar tu gente.")
                : t("Entra para ver tus grupos.")}
            </p>

            {(mode === "signup" || import.meta.env["VITE_GOOGLE_AUTH_ENABLED"] === "true") && (
              <div className="my-5 rounded-xl border border-border bg-background p-4">
                <p className="mb-3 text-sm font-semibold">
                  {t("afin3 es para mayores de 18 años.")}
                </p>
                <label
                  className="flex cursor-pointer items-start gap-3 text-sm"
                  htmlFor="adult-confirmation"
                >
                  <input
                    id="adult-confirmation"
                    type="checkbox"
                    form="auth-form"
                    required={mode === "signup"}
                    checked={adultConfirmed}
                    onChange={(e) => setAdultConfirmed(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
                  />
                  <span>{t("Confirmo que tengo 18 años o más.")}</span>
                </label>
              </div>
            )}

            {import.meta.env["VITE_GOOGLE_AUTH_ENABLED"] === "true" && (
              <>
                <div className="mt-6 grid gap-3">
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={oauth}
                    disabled={loading || !adultConfirmed}
                  >
                    <GoogleIcon />
                    {t(" Continuar con Google")}
                  </Button>
                </div>

                <div className="my-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <span className="h-0.5 flex-1 bg-ink/15" />
                  {t(" o con email")} <span className="h-0.5 flex-1 bg-ink/15" />
                </div>
              </>
            )}

            <form id="auth-form" onSubmit={onSubmit} className="grid gap-4">
              {mode === "signup" && (
                <div className="grid gap-1.5">
                  <Label htmlFor="name">{t("Tu nombre")}</Label>
                  <Input
                    id="name"
                    required
                    maxLength={40}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t("Lucía")}
                  />
                </div>
              )}
              <div className="grid gap-1.5">
                <Label htmlFor="email">{t("Email")}</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@email.com"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="password">{t("Contraseña")}</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <Button
                type="submit"
                size="lg"
                disabled={loading || (mode === "signup" && !adultConfirmed)}
              >
                {loading ? t("Un momento…") : mode === "signup" ? t("Crear cuenta") : t("Entrar")}
              </Button>
            </form>

            {mode === "signin" && (
              <div className="mt-4 grid gap-2">
                {confirmationProblem && (
                  <p role="alert" className="text-sm text-destructive">
                    {t(
                      "El enlace de confirmación es inválido o ha caducado. Escribe tu email y solicita uno nuevo.",
                    )}
                  </p>
                )}
                <Button
                  type="button"
                  variant="outline"
                  disabled={resending || !z.string().email().safeParse(email.trim()).success}
                  onClick={resendConfirmation}
                >
                  {resending ? t("Enviando…") : t("Reenviar confirmación")}
                </Button>
                {resendNotice && (
                  <p role="status" className="text-sm">
                    {resendNotice}
                  </p>
                )}
              </div>
            )}
            {mode === "signin" && (
              <Link to="/confirmar" className="mt-4 inline-block text-sm font-semibold underline">
                {t("Tengo un código de confirmación")}
              </Link>
            )}
            {mode === "signin" && (
              <Link to="/recuperar" className="mt-4 inline-block text-sm font-semibold underline">
                {t("He olvidado mi contraseña")}
              </Link>
            )}
            <p className="mt-6 text-center text-sm text-muted-foreground">
              {mode === "signup" ? t("¿Ya tienes cuenta?") : t("¿Aún no tienes cuenta?")}{" "}
              <button
                type="button"
                className="font-semibold text-primary underline-offset-4 hover:underline"
                onClick={() => setMode(mode === "signup" ? "signin" : "signup")}
              >
                {mode === "signup" ? t("Entra") : t("Regístrate")}
              </button>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
function GoogleIcon() {
  useLanguage();
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.96 10.96 0 0 0 12 1 11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38z"
      />
    </svg>
  );
}
