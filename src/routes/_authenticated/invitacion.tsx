import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { t, useLanguage } from "@/i18n";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { reactionErrorMessage } from "@/lib/plans";
export const Route = createFileRoute("/_authenticated/invitacion")({
  validateSearch: (search: Record<string, unknown>) => ({
    codigo:
      typeof search["codigo"] === "string" && /^[a-f0-9]{64}$/.test(search["codigo"])
        ? search["codigo"]
        : "",
  }),
  component: PrivateInvitation,
});
function PrivateInvitation() {
  useLanguage();
  const { codigo } = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const accept = useMutation({
    mutationFn: async () => {
      const r = await supabase.rpc("accept_group_invitation", { p_token: codigo });
      if (r.error) throw r.error;
      return r.data;
    },
    onSuccess: async (id) => {
      await qc.invalidateQueries();
      await navigate({ to: "/grupos/$groupId", params: { groupId: id }, replace: true });
    },
  });
  return (
    <div className="sticker mx-auto max-w-lg p-6">
      <h1 className="text-3xl font-extrabold">{t("Invitación a un grupo privado")}</h1>
      <p className="mt-4 text-muted-foreground">
        {t(
          "Si el enlace sigue disponible, al aceptarlo entrarás en el grupo. Se aplicará el límite de grupos de tu plan.",
        )}
      </p>
      <Button
        className="mt-5"
        disabled={!codigo || accept.isPending}
        onClick={() => accept.mutate()}
      >
        {accept.isPending ? t("Aceptando invitación…") : t("Aceptar invitación")}
      </Button>
      {(!codigo || accept.isError) && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {accept.error
            ? reactionErrorMessage(
                accept.error,
                t(
                  "La invitación no está disponible: puede haber caducado, estar anulada o haberse utilizado. Pide una nueva al administrador del grupo.",
                ),
              )
            : t(
                "La invitación no está disponible: puede haber caducado, estar anulada o haberse utilizado. Pide una nueva al administrador del grupo.",
              )}
        </p>
      )}
      <div className="mt-5">
        <Link to="/grupos" className="underline">
          {t("Volver a mis grupos")}
        </Link>
      </div>
    </div>
  );
}
