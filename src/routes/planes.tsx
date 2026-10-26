import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, ArrowLeft } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { plans } from "@/lib/plans";

export const Route = createFileRoute("/planes")({
  head: () => ({ meta: [{ title: "Planes — afín" }] }),
  component: PlansPage,
});

export function PlansPage() {
  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6">
      <header className="flex items-center justify-between gap-4">
        <Link to="/" aria-label="afín, inicio">
          <Logo />
        </Link>
        <Button asChild variant="outline">
          <Link to="/descubrir">
            <ArrowLeft /> Descubrir
          </Link>
        </Button>
      </header>
      <div className="mx-auto mb-10 mt-16 max-w-2xl text-center">
        <span className="rounded-full border-2 border-ink bg-accent px-4 py-1 text-sm font-bold">
          A tu ritmo
        </span>
        <h1 className="mt-6 text-4xl font-extrabold sm:text-6xl">Tu gente empieza aquí.</h1>
        <p className="mt-4 text-muted-foreground">
          Empieza gratis. Estamos preparando Pro y Premium; sus precios y ventajas todavía no están
          definidos.
        </p>
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        {plans.map((plan) => (
          <section key={plan.id} className="sticker flex flex-col p-6 sm:p-8">
            <p className="text-sm font-bold text-muted-foreground">
              {plan.available ? "Disponible" : "Próximamente"}
            </p>
            <h2 className="mt-3 text-3xl font-extrabold">{plan.name}</h2>
            <p className="mt-5 text-3xl font-bold">{plan.price}</p>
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
                  Crear cuenta gratuita
                </Link>
              </Button>
            ) : (
              <Button disabled variant="outline" size="lg">
                Próximamente
              </Button>
            )}
          </section>
        ))}
      </div>
      <p className="mx-auto mt-8 max-w-xl text-center text-sm text-muted-foreground">
        Pro y Premium aún no se pueden contratar. Tu cuenta conserva las funciones gratuitas
        actuales y no se realizará ningún cobro.
      </p>
    </main>
  );
}
