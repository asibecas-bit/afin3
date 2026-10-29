import { t, useLanguage } from "@/i18n";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { canDeleteGroupQuery, type Group, type Interest } from "@/lib/queries";
export function DeleteGroupButton({
  userId,
  groupId,
  interestId,
  groupName,
  displayName,
}: {
  userId: string;
  groupId: string;
  interestId: string;
  groupName: string;
  displayName?: string;
}) {
  useLanguage();
  const label = displayName ?? groupName;
  const permission = useQuery(canDeleteGroupQuery(userId, groupId));
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function changeOpen(value: boolean) {
    if (busy) return;
    setOpen(value);
    setConfirmation("");
    setError("");
  }
  async function remove(e: React.FormEvent) {
    e.preventDefault();
    if (busy || confirmation.trim() !== label) return;
    setBusy(true);
    setError("");
    try {
      const { data, error } = await supabase.rpc("delete_custom_group", {
        p_group_id: groupId,
        p_confirmation: groupName,
      });
      if (error) throw error;
      if (data !== true) throw new Error("Delete not confirmed");
    } catch {
      setError(t("No se pudo confirmar la eliminación. Revisa tu conexión y vuelve a intentarlo."));
      setBusy(false);
      return;
    }
    // Drop the deleted catalog entries before navigating so the list never flashes stale cards.
    qc.setQueryData<Group[]>(["groups"], (old) => old?.filter((g) => g.id !== groupId));
    qc.setQueryData<Interest[]>(["interests"], (old) => old?.filter((i) => i.id !== interestId));
    setOpen(false);
    toast.success(t("Grupo y mensajes eliminados"));
    await navigate({ to: "/grupos" });
    qc.removeQueries({ queryKey: ["group", groupId], exact: true });
    qc.removeQueries({ queryKey: ["messages", groupId], exact: true });
    qc.removeQueries({ queryKey: ["group-members", groupId], exact: true });
    qc.removeQueries({ queryKey: ["can-delete-group", userId, groupId], exact: true });
    await Promise.all(
      [
        "groups",
        "interests",
        "my-reactions",
        "my-memberships",
        "member-counts",
        "like-counts",
        "location-matches",
        "shared-groups",
        "notifications",
        "notifications-unread",
        "group-polls",
        "activities",
        "group-creator",
        "moderation-reports",
        "my-safety-reports",
      ].map((key) => qc.invalidateQueries({ queryKey: [key] })),
    );
  }
  if (permission.isError)
    return (
      <Button size="sm" variant="outline" onClick={() => permission.refetch()}>
        {t("Reintentar permisos de eliminación")}
      </Button>
    );
  if (permission.data !== true) return null;
  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive" size="sm">
          <Trash2 aria-hidden />
          {t(" Eliminar grupo")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-2xl border-2 border-ink sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="pr-5 text-2xl font-extrabold">
            {t("Eliminar «")}
            {label}»
          </DialogTitle>
          <DialogDescription>
            {t(
              "Solo el creador o el administrador general pueden borrar este grupo. Se eliminarán definitivamente el grupo, sus mensajes, actividades y encuestas para todas las personas. Se quitará de los intereses y se liberará la plaza que ocupa en los planes de sus miembros. Las copias incluidas en denuncias podrán conservarse para revisión de moderación. Esta acción no se puede deshacer.",
            )}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={remove} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="delete-group-confirmation">
              {t("Escribe el nombre del grupo para confirmar")}
            </Label>
            <p className="break-words text-sm font-bold">{label}</p>
            <Input
              id="delete-group-confirmation"
              autoComplete="off"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              disabled={busy}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {t(error)}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => changeOpen(false)}
            >
              {t("Cancelar")}
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={busy || confirmation.trim() !== label}
            >
              {busy ? t("Eliminando…") : t("Eliminar definitivamente")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
