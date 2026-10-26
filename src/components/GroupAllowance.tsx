import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { effectivePlan, plans } from "@/lib/plans";
import { myReactionsQuery, mySubscriptionQuery } from "@/lib/queries";

export function GroupAllowance({ userId }: { userId: string }) {
  const subscription = useQuery(mySubscriptionQuery(userId));
  const reactions = useQuery(myReactionsQuery(userId));
  if (subscription.isPending || reactions.isPending)
    return (
      <p role="status" className="text-sm">
        Consultando plazas de grupos…
      </p>
    );
  if (subscription.isError || reactions.isError)
    return (
      <p role="alert" className="text-sm">
        No se pudo consultar tu límite de grupos. Recarga la página para reintentarlo.
      </p>
    );
  const planId = effectivePlan(subscription.data.plan, subscription.data.status);
  const plan = plans.find((p) => p.id === planId)!;
  const used = reactions.data.filter((r) => r.reaction === "like").length;
  const full = plan.groupLimit !== null && used >= plan.groupLimit;
  return (
    <section className="rounded-xl border-2 border-ink bg-muted p-4" aria-label="Plazas de grupos">
      <p className="font-bold">
        {plan.name} ·{" "}
        {plan.groupLimit === null
          ? `${used} grupos · sin límite`
          : `${used} de ${plan.groupLimit} ${plan.groupLimit === 1 ? "grupo" : "grupos"}`}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        Los grupos en formación también ocupan una plaza. Puedes liberarla saliendo de un grupo o
        retirando un interés desde Mis grupos.
      </p>
      {full && (
        <p role="status" className="mt-2 text-sm font-semibold">
          Has alcanzado tu límite de grupos.
        </p>
      )}
      <Link to="/planes" className="mt-2 inline-block text-sm font-semibold underline">
        Ver planes
      </Link>
    </section>
  );
}
