import { t, useLanguage } from "@/i18n";
import { toast } from "sonner";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
export function DeleteAccount() {
  useLanguage();
  const [open, setOpen] = useState(false),
    [confirmation, setConfirmation] = useState(""),
    [ack, setAck] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [reauth, setReauth] = useState(false);
  const qc = useQueryClient(),
    navigate = useNavigate();
  async function identify() {
    setBusy(true);
    try {
      await supabase.auth.signOut({ scope: "local" });
      await qc.cancelQueries();
      qc.clear();
      await navigate({ to: "/auth", search: { redirect: "/cuenta", mode: "signin" } });
    } catch {
      setError(t("No se pudo preparar el acceso. Vuelve a intentarlo."));
      setBusy(false);
    }
  }
  async function remove(e: React.FormEvent) {
    e.preventDefault();
    if (busy || confirmation !== "ELIMINAR MI CUENTA" || !ack) return;
    setBusy(true);
    setError("");
    setReauth(false);
    try {
      const { data, error } = await supabase.functions.invoke("delete-account", {
        body: { confirmation, acknowledged: ack },
      });
      if (error) {
        let code = "";
        try {
          code = (await error.context?.json())?.error ?? "";
        } catch {
          /* Generic transport failure. */
        }
        if (code === "AFIN_REAUTH_REQUIRED") {
          setReauth(true);
          throw new Error(
            t(
              "Para confirmar que eres tú, vuelve a iniciar sesión y repite la eliminación durante los siguientes 10 minutos.",
            ),
          );
        }
        throw new Error(
          t(
            "No se pudo confirmar el borrado. Si tu sesión se ha cerrado, entra de nuevo para comprobar tu cuenta.",
          ),
        );
      }
      if (data?.deleted !== true)
        throw new Error(t("No se pudo confirmar el borrado. Vuelve a intentarlo."));
      await qc.cancelQueries().catch(() => {});
      qc.clear();
      await supabase.removeAllChannels().catch(() => {});
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
      try {
        sessionStorage.removeItem("afin-after-login");
      } catch {
        /* Storage may be disabled. */
      }
      toast.success(t("Tu cuenta se ha eliminado"));
      await navigate({ to: "/cuenta-eliminada", replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : t("No se pudo completar la eliminación."));
      setBusy(false);
    }
  }
  return (
    <section className="sticker mt-6 border-destructive/60 p-6">
      <h2 className="text-2xl font-bold">{t("Eliminar mi cuenta")}</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {t(
          "Borra tu cuenta y tus datos de participación. Es definitivo y también elimina los grupos que hayas creado, para todos sus miembros.",
        )}
      </p>
      <Dialog
        open={open}
        onOpenChange={(v) => {
          if (busy) return;
          setOpen(v);
          setConfirmation("");
          setAck(false);
          setError("");
          setReauth(false);
        }}
      >
        <DialogTrigger asChild>
          <Button className="mt-4" variant="destructive">
            {t("Eliminar mi cuenta")}
          </Button>
        </DialogTrigger>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("Eliminar definitivamente mi cuenta")}</DialogTitle>
            <DialogDescription>
              {t(
                "Esta acción no se puede deshacer. Solo se eliminará la cuenta con la que has iniciado sesión.",
              )}
            </DialogDescription>
          </DialogHeader>
          <ul className="list-disc space-y-2 pl-5 text-sm">
            <li>
              {t(
                "Se borran tu perfil, ubicación, intereses, membresías, votos, bloqueos y notificaciones.",
              )}
            </li>
            <li>
              {t(
                "Se eliminan tus mensajes, propuestas y encuestas. Los grupos creados por ti desaparecen con su contenido para todas las personas.",
              )}
            </li>
            <li>
              {t(
                "Las denuncias y registros necesarios para moderación o reclamaciones pueden conservarse con acceso restringido. No se eliminan las copias guardadas por otras personas.",
              )}
            </li>
            <li>
              {t("Se revocan tus sesiones. No hay cobros automáticos activos en esta versión.")}
            </li>
          </ul>
          <form onSubmit={remove} className="grid gap-4">
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={ack}
                disabled={busy}
                onChange={(e) => setAck(e.target.checked)}
                className="mt-1"
              />
              {t("Entiendo que se borrarán mi cuenta y mis grupos para todos sus miembros.")}
            </label>
            <div className="grid gap-2">
              <Label htmlFor="delete-account-confirmation">{t("Escribe ELIMINAR MI CUENTA")}</Label>
              <Input
                id="delete-account-confirmation"
                autoComplete="off"
                value={confirmation}
                disabled={busy}
                onChange={(e) => setConfirmation(e.target.value)}
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {t(error)}
              </p>
            )}
            {reauth && (
              <Button type="button" variant="outline" disabled={busy} onClick={identify}>
                {t("Volver a identificarme")}
              </Button>
            )}
            <div className="flex flex-wrap justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setOpen(false)}
              >
                {t("Cancelar")}
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={busy || !ack || confirmation !== "ELIMINAR MI CUENTA"}
              >
                {busy ? t("Eliminando…") : t("Eliminar definitivamente mi cuenta")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
