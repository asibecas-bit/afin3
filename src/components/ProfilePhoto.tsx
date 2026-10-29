import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { t, useLanguage } from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { saveAvatar, validateAvatar, cleanupAvatarFile } from "@/lib/avatar";
import { PersonAvatar } from "./Avatar";
import { Button } from "./ui/button";

export function ProfilePhoto({ userId, name }: { userId: string; name: string }) {
  useLanguage();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [cleanupPending, setCleanupPending] = useState<string | null>(null);
  const qc = useQueryClient();
  const profile = useQuery({
    queryKey: ["profile-photo", userId],
    queryFn: async () => {
      const result = await supabase
        .from("profiles")
        .select("avatar_path")
        .eq("id", userId)
        .single();
      if (result.error) throw result.error;
      return result.data;
    },
  });
  const save = useMutation({
    mutationFn: (file: File | null) => saveAvatar(userId, file),
    onMutate: () => setError(""),
    onSuccess: async (result, file) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["person-avatar", userId] }),
        qc.invalidateQueries({ queryKey: ["profile-photo", userId] }),
        qc.invalidateQueries({ queryKey: ["group-members"] }),
      ]);
      toast.success(file ? t("Foto actualizada") : t("Foto eliminada"));
      setCleanupPending(result.pendingRemoval);
    },
    onError: () => setError(t("No se pudo guardar la foto. Inténtalo de nuevo.")),
  });
  const cleanup = useMutation({
    mutationFn: async () => {
      if (cleanupPending && !(await cleanupAvatarFile(userId, cleanupPending))) throw new Error();
    },
    onSuccess: () => setCleanupPending(null),
    onError: () => setError(t("No se pudo completar el borrado. Inténtalo de nuevo.")),
  });
  return (
    <div className="mt-5 border-b border-border pb-5">
      <p className="font-semibold">{t("Foto de perfil")}</p>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <PersonAvatar id={userId} name={name} className="size-20 text-2xl" />
        <div className="grid gap-2">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={save.isPending || profile.isPending || profile.isError}
              onClick={() => input.current?.click()}
            >
              {save.isPending
                ? t("Guardando…")
                : profile.data?.avatar_path
                  ? t("Cambiar foto")
                  : t("Subir foto")}
            </Button>
            {profile.data?.avatar_path && (
              <Button
                type="button"
                variant="ghost"
                disabled={save.isPending}
                onClick={() => save.mutate(null)}
              >
                {t("Quitar foto")}
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {t("JPG, PNG o WebP · Máximo 8 MB · Recorte cuadrado centrado")}
          </p>
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label={t("Seleccionar foto de perfil")}
        disabled={save.isPending}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          try {
            validateAvatar(file);
            save.mutate(file);
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : t("No se pudo preparar la foto."));
          }
        }}
      />
      <p className="mt-3 text-sm text-muted-foreground">
        {t("Tu foto es opcional. La verán las personas con las que compartas grupo.")}
      </p>
      {profile.isError && (
        <div role="alert">
          <p>{t("No se pudo cargar tu foto.")}</p>
          <Button variant="outline" onClick={() => profile.refetch()}>
            {t("Reintentar")}
          </Button>
        </div>
      )}
      {cleanupPending && (
        <div role="alert" className="mt-2 text-sm">
          <p>{t("La foto anterior está pendiente de borrado.")}</p>
          <Button
            type="button"
            variant="outline"
            disabled={cleanup.isPending || save.isPending}
            onClick={() => cleanup.mutate()}
          >
            {t("Reintentar borrado")}
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
      {save.isPending && (
        <p role="status" className="mt-2 text-sm">
          {t("Guardando foto…")}
        </p>
      )}
    </div>
  );
}
