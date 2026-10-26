import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/restablecer")({
  ssr: false,
  head: () => ({ meta: [{ title: "Nueva contraseña — afín" }] }),
  component: ResetPage,
});

function ResetPage() {
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let mounted = true;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) setReady(Boolean(session));
    });
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (mounted) setReady(!error && Boolean(data.session));
      })
      .catch(() => {
        if (mounted) setReady(false);
      });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password !== confirmation) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setDone(true);
      setPassword("");
      setConfirmation("");
    } catch {
      setError("No se pudo actualizar. Comprueba el enlace o solicita uno nuevo.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <section className="sticker p-7">
        <h1 className="text-3xl font-extrabold">Nueva contraseña</h1>
        {ready === null ? (
          <p role="status" className="mt-5">
            Comprobando enlace…
          </p>
        ) : done ? (
          <div className="mt-5">
            <p role="status">Contraseña actualizada.</p>
            <Button asChild className="mt-5">
              <Link to="/cuenta">Ir a mi cuenta</Link>
            </Button>
          </div>
        ) : !ready ? (
          <div className="mt-5">
            <p role="alert">El enlace no es válido o ha caducado.</p>
            <Link to="/recuperar" className="mt-4 inline-block underline">
              Solicitar otro enlace
            </Link>
          </div>
        ) : (
          <form className="mt-5 grid gap-4" onSubmit={submit}>
            <Label htmlFor="new-password">Nueva contraseña</Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Label htmlFor="confirm-password">Repetir contraseña</Label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
            />
            {error && <p role="alert">{error}</p>}
            <Button type="submit" disabled={busy}>
              {busy ? "Guardando…" : "Guardar contraseña"}
            </Button>
          </form>
        )}
      </section>
    </main>
  );
}
