import { t, useLanguage } from "@/i18n";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, ArrowLeft } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { formatPlanPrice, plans, type BillingPeriod } from "@/lib/plans";
export const Route = createFileRoute("/planes")({
  head: () => ({
    meta: [
      {
        get title() {
          return t("Planes — afín");
        },
      },
    ],
  }),
  component: PlansPage,
});
export function PlansPage() {
  useLanguage();
  const [period, setPeriod] = useState<BillingPeriod>("monthly");
  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6">
      <header className="flex items-center justify-between gap-4">
        <Link to="/" aria-label={t("afín, inicio")}>
          <Logo />
        </Link>
        <Button asChild variant="outline">
          <Link to="/descubrir">
            <ArrowLeft />
            {t(" Descubrir")}
          </Link>
        </Button>
      </header>
      <div className="mx-auto mb-10 mt-16 max-w-2xl text-center">
        <span className="rounded-full border-2 border-ink bg-accent px-4 py-1 text-sm font-bold">
          {t("A tu ritmo")}
        </span>
        <h1 className="mt-6 text-4xl font-extrabold sm:text-6xl">{t("Tu gente empieza aquí.")}</h1>
        <p className="mt-4 text-muted-foreground">
          {t(
            "Tres grupos para empezar, cinco para descubrir más o todos los que quieras. Elige el ritmo que va contigo.",
          )}
        </p>
      </div>
      <div
        className="mb-8 flex justify-center"
        role="group"
        aria-label={t("Periodo de facturación")}
      >
        <div className="inline-flex gap-1 rounded-full border-2 border-ink bg-card p-1">
          {(["monthly", "yearly"] as const).map((value) => (
            <Button
              key={value}
              type="button"
              variant={period === value ? "default" : "ghost"}
              className="rounded-full"
              aria-pressed={period === value}
              onClick={() => setPeriod(value)}
            >
              {value === "monthly" ? t("Mensual") : t("Anual")}
            </Button>
          ))}
        </div>
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        {plans.map((plan) => (
          <section key={plan.id} className="sticker flex flex-col p-6 sm:p-8">
            <p className="text-sm font-bold text-muted-foreground">
              {plan.available ? t("Disponible") : t("Próximamente")}
            </p>
            <h2 className="mt-3 text-3xl font-extrabold">{plan.name}</h2>
            <p className="mt-5 text-4xl font-extrabold">
              {formatPlanPrice(period === "monthly" ? plan.monthlyCents : plan.yearlyCents)}
              <span className="text-base font-semibold text-muted-foreground">
                {period === "monthly" ? t(" / mes") : t(" / año")}
              </span>
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {plan.id === "free"
                ? t("Sin suscripción de pago")
                : period === "monthly"
                  ? t("O {0} al año", formatPlanPrice(plan.yearlyCents))
                  : t("Un pago anual de {0}", formatPlanPrice(plan.yearlyCents))}
            </p>
            <p className="mt-3 text-muted-foreground">{plan.description}</p>
            <ul className="my-6 grid flex-1 content-start gap-3">
              {plan.features.map((feature) => (
                <li key={feature} className="flex gap-2 text-sm">
                  <Check className="size-4 shrink-0" aria-hidden />
                  {feature}
                </li>
              ))}
            </ul>
            {plan.available ? (
              <Button asChild size="lg">
                <Link to="/auth" search={{ redirect: "/cuenta" }}>
                  {t("Crear cuenta gratuita")}
                </Link>
              </Button>
            ) : (
              <Button disabled variant="outline" size="lg">
                {t("Próximamente")}
              </Button>
            )}
          </section>
        ))}
      </div>
      <p className="mx-auto mt-8 max-w-xl text-center text-sm text-muted-foreground">
        {t(
          "Los límites incluyen los grupos activos y en formación, tanto al crearlos como al unirte. Pro y Premium aún no se pueden contratar; los precios mostrados son los previstos.",
        )}
      </p>
    </main>
  );
}
