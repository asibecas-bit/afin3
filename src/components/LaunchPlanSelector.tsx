import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { t, useLanguage } from "@/i18n";
import { plans, type PlanId } from "@/lib/plans";
import { launchPlansQuery } from "@/lib/launch-plans";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export function LaunchPlanButton({
  planId,
  currentPlan,
  disabled = false,
}: {
  planId: PlanId;
  currentPlan?: PlanId | undefined;
  disabled?: boolean;
}) {
  useLanguage();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const plan = plans.find((p) => p.id === planId)!;
  const choose = useMutation({
    mutationFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        await navigate({ to: "/auth", search: { redirect: "/planes" } });
        return null;
      }
      const { error } = await supabase.rpc("choose_free_launch_plan", { p_plan: planId });
      if (error) throw error;
      return user.id;
    },
    onSuccess: async (userId) => {
      if (!userId) return;
      await qc.invalidateQueries({ queryKey: ["my-subscription", userId] });
      toast.success(t("Plan {0} activado sin coste.", plan.name));
    },
    onError: (error) => {
      if (error.message === "AFIN_PLAN_TOO_SMALL")
        toast.error(
          t(
            "Este plan admite menos grupos de los que tienes. Sal de algún grupo o retira intereses en formación antes de cambiar.",
          ),
        );
      else if (error.message === "AFIN_LAUNCH_CLOSED") {
        qc.invalidateQueries({ queryKey: ["launch-plans-available"] });
        toast.error(
          t(
            "La activación gratuita de planes ya no está disponible. No se ha realizado ningún cobro.",
          ),
        );
      } else toast.error(t("No se pudo cambiar el plan. Inténtalo de nuevo."));
    },
  });
  return (
    <Button
      size="lg"
      variant={currentPlan === planId ? "outline" : "default"}
      disabled={disabled || choose.isPending || currentPlan === planId}
      onClick={() => choose.mutate()}
    >
      {choose.isPending
        ? t("Activando…")
        : currentPlan === planId
          ? t("Tu plan actual")
          : t("Elegir {0} gratis", plan.name)}
    </Button>
  );
}
export function LaunchPlanSelector({ currentPlan }: { currentPlan?: PlanId | undefined }) {
  useLanguage();
  const offer = useQuery(launchPlansQuery);
  if (offer.isPending) return <p role="status">{t("Consultando disponibilidad de planes…")}</p>;
  if (offer.isError)
    return (
      <div role="alert">
        <p>{t("No se pudo consultar la disponibilidad de planes.")}</p>
        <Button variant="outline" onClick={() => offer.refetch()}>
          {t("Reintentar")}
        </Button>
      </div>
    );
  if (!offer.data) return null;
  return (
    <div className="mt-4 rounded-xl border-2 border-ink bg-accent/25 p-4">
      <h3 className="font-bold">{t("Todos los planes gratis durante el lanzamiento")}</h3>
      <p className="mt-2 text-sm">
        {t(
          "Elige Gratuita, Pro o Premium sin pagar y sin tarjeta. No se activarán cobros automáticamente.",
        )}
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {plans.map((plan) => (
          <LaunchPlanButton
            key={plan.id}
            planId={plan.id}
            currentPlan={currentPlan}
            disabled={!currentPlan}
          />
        ))}
      </div>
    </div>
  );
}
