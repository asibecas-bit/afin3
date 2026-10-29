import { t, useLanguage } from "@/i18n";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MoreHorizontal, Ban, Flag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { myBlocksQuery, reportReasons, refreshSafety, setUserBlock } from "@/lib/safety";
export function UserSafetyMenu({
  userId,
  targetId,
  targetName,
  groupId,
  messageId,
}: {
  userId: string;
  targetId: string | null;
  targetName: string;
  groupId: string;
  messageId?: string;
}) {
  useLanguage();
  const qc = useQueryClient();
  const blocks = useQuery(myBlocksQuery(userId));
  const blocked = blocks.data?.some((b) => b.blocked_id === targetId) ?? false;
  const [mode, setMode] = useState<"block" | "report" | null>(null);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (targetId === userId) return null;
  function open(value: "block" | "report") {
    setMode(value);
    setError("");
    setReason("");
    setDetails("");
  }
  async function block(value: boolean) {
    if (!targetId || busy) return;
    setBusy(true);
    setError("");
    try {
      await setUserBlock(qc, userId, targetId, targetName, value);
      setMode(null);
      toast.success(value ? t("Usuario bloqueado para ti") : t("Usuario desbloqueado"));
    } catch {
      setError(t("No se pudo guardar el bloqueo. Inténtalo de nuevo."));
      toast.error(t("No se pudo guardar el bloqueo."));
    } finally {
      setBusy(false);
    }
  }
  async function report(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !reportReasons.some((r) => r.id === reason)) return;
    setBusy(true);
    setError("");
    try {
      const { data, error } = await supabase.rpc("report_user", {
        p_group: groupId,
        p_target: targetId,
        p_message: messageId ?? null,
        p_reason: reason,
        p_details: details.trim(),
      });
      if (error) throw error;
      if (!data) throw new Error("Missing report");
      await refreshSafety(qc);
      setMode(null);
      toast.success(t("Denuncia enviada para revisión"));
    } catch {
      setError(
        t("No se pudo enviar la denuncia. Comprueba que sigues en el grupo e inténtalo de nuevo."),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={t("Opciones de {0}", targetName)}
            disabled={busy}
          >
            <MoreHorizontal aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {targetId && (
            <DropdownMenuItem onSelect={() => (blocked ? block(false) : open("block"))}>
              <Ban className="mr-2 size-4" />
              {blocked ? t("Desbloquear usuario") : t("Bloquear usuario")}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => open("report")}>
            <Flag className="mr-2 size-4" />
            {messageId ? t("Denunciar mensaje") : t("Denunciar usuario")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog
        open={mode !== null}
        onOpenChange={(value) => {
          if (!busy && !value) setMode(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-2xl border-2 border-ink sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="pr-5 text-2xl font-extrabold">
              {mode === "block"
                ? t("Bloquear a {0}", targetName)
                : messageId
                  ? t("Denunciar mensaje")
                  : t("Denunciar a {0}", targetName)}
            </DialogTitle>
            <DialogDescription>
              {mode === "block"
                ? t(
                    "Dejarás de ver sus mensajes y actividades y de recibir los avisos correspondientes. El bloqueo es personal: esa persona puede seguir en los mismos grupos. Puedes deshacerlo desde Seguridad.",
                  )
                : t(
                    "La denuncia se enviará a moderación. Tu identidad no se muestra en el panel de denuncias y no se avisa a la persona denunciada.",
                  )}
            </DialogDescription>
          </DialogHeader>
          {mode === "block" ? (
            <div className="grid gap-4">
              {error && <p role="alert">{t(error)}</p>}
              <Button disabled={busy} onClick={() => block(true)}>
                {busy ? t("Bloqueando…") : t("Confirmar bloqueo")}
              </Button>
            </div>
          ) : (
            <form onSubmit={report} className="grid gap-4">
              <fieldset disabled={busy} className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="report-reason">{t("Motivo")}</Label>
                  <select
                    id="report-reason"
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="h-11 w-full rounded-xl border-2 border-ink bg-background px-3 text-sm"
                  >
                    <option value="" disabled>
                      {t("Selecciona un motivo")}
                    </option>
                    {reportReasons.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="report-details">{t("Detalles (opcional)")}</Label>
                  <Textarea
                    id="report-details"
                    maxLength={1000}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder={t("Explica qué ha ocurrido para facilitar la revisión.")}
                  />
                </div>
                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {t(error)}
                  </p>
                )}
                <Button type="submit" disabled={!reason}>
                  {busy ? t("Enviando…") : t("Enviar denuncia")}
                </Button>
              </fieldset>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
