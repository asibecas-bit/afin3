import { t, useLanguage } from "@/i18n";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { effectivePlan, plans } from "@/lib/plans";
import { myReactionsQuery, mySubscriptionQuery } from "@/lib/queries";
export function GroupAllowance({ userId }: { userId: string }) {
  useLanguage();
  const subscription = useQuery(mySubscriptionQuery(userId));
  const reactions = useQuery(myReactionsQuery(userId));
  if (subscription.isPending || reactions.isPending)
    return (
      <p role="status" className="text-sm">
        {t("Consultando plazas de grupos…")}
      </p>
    );
  if (subscription.isError || reactions.isError)
    return (
      <p role="alert" className="text-sm">
        {t("No se pudo consultar tu límite de grupos. Recarga la página para reintentarlo.")}
      </p>
    );
  const planId = effectivePlan(subscription.data.plan, subscription.data.status);
  const plan = plans.find((p) => p.id === planId)!;
  const used = reactions.data.filter((r) => r.reaction === "like").length;
  const full = plan.groupLimit !== null && used >= plan.groupLimit;
  return (
    <section
      className="rounded-xl border-2 border-ink bg-muted p-4"
      aria-label={t("Plazas de grupos")}
    >
      <p className="font-bold">
        {plan.name} ·{" "}
        {plan.groupLimit === null
          ? t("{0} grupos · sin límite", used)
          : t("{0} de {1} grupos", used, plan.groupLimit)}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {t(
          "Los grupos en formación también ocupan una plaza. Puedes liberarla saliendo de un grupo o retirando un interés desde Mis grupos.",
        )}
      </p>
      {full && (
        <p role="status" className="mt-2 text-sm font-semibold">
          {t("Has alcanzado tu límite de grupos.")}
        </p>
      )}
      <Link to="/planes" className="mt-2 inline-block text-sm font-semibold underline">
        {t("Ver planes")}
      </Link>
    </section>
  );
}
