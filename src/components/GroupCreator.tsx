import { t, useLanguage } from "@/i18n";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
export function GroupCreator({ groupId, userId }: { groupId: string; userId: string }) {
  useLanguage();
  const creator = useQuery({
    queryKey: ["group-creator", groupId, userId],
    refetchInterval: 30000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("group_creator", { p_group: groupId });
      if (error) throw error;
      return data[0] ?? null;
    },
  });
  if (creator.isPending)
    return (
      <p className="mt-1 text-xs text-muted-foreground" role="status">
        {t("Consultando creador…")}
      </p>
    );
  if (creator.isError)
    return (
      <p className="mt-1 text-xs text-muted-foreground">{t("No se pudo consultar el creador.")}</p>
    );
  const info = creator.data;
  if (!info) return null;
  return (
    <p className="mt-1 break-words text-sm text-muted-foreground">
      {info.kind === "automatic" ? (
        t("Creado automáticamente por afin3")
      ) : info.kind === "private" ? (
        t("Únete para ver quién creó el grupo")
      ) : info.kind === "unavailable" ? (
        t("Creador: cuenta no disponible")
      ) : (
        <>
          {t("Creado por ")}
          <span className="font-semibold text-foreground">{info.display_name}</span>
          {info.is_self ? t(" (tú)") : ""}
        </>
      )}
    </p>
  );
}
