import { t, useLanguage } from "@/i18n";
import { LandingAccountLink } from "@/components/LandingAccountLink";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Heart, MessagesSquare, Sparkles } from "lucide-react";
import heroImg from "@/assets/hero-tribus-photo.webp";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        get title() {
          return t("afín — encuentra a tu gente por lo que te gusta");
        },
      },
      {
        name: "description",
        content: t(
          "Desliza temas que te interesan. Cuando 3 personas coinciden, afín crea el grupo y os abre un chat.",
        ),
      },
      { property: "og:title", content: t("afín — encuentra a tu gente") },
      {
        property: "og:description",
        content: t("Grupos que nacen solos a partir de lo que te gusta."),
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});
const steps = [
  {
    icon: Heart,
    tone: "bg-primary text-primary-foreground",
    get title() {
      return t("Desliza temas");
    },
    get text() {
      return t("Simulación, música, senderismo… di sí o no a cada afición.");
    },
  },
  {
    icon: Sparkles,
    tone: "bg-accent text-accent-foreground",
    get title() {
      return t("Coincidís");
    },
    get text() {
      return t("Cuando 3 personas comparten un interés, el grupo nace solo.");
    },
  },
  {
    icon: MessagesSquare,
    tone: "bg-sage text-sage-foreground",
    get title() {
      return t("Habláis");
    },
    get text() {
      return t("Entras directo al chat del grupo para conoceros y quedar.");
    },
  },
];
function Landing() {
  useLanguage();
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex h-20 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <div className="flex items-center gap-3">
          <Link to="/planes" className="text-sm font-semibold">
            {t("Planes")}
          </Link>
          <LandingAccountLink />
        </div>
      </header>

      <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 pb-16 pt-6 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:pt-12">
        <div className="animate-pop-in">
          <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-accent px-3 py-1 text-xs font-bold uppercase tracking-wider shadow-print-sm">
            <Sparkles className="size-3.5" />
            {t(" Grupos que nacen solos")}
          </span>
          <h1 className="mt-6 text-5xl font-extrabold leading-[0.95] sm:text-7xl">
            {t("Lo que te gusta te lleva a")}{" "}
            <span className="relative inline-block">
              <span className="relative z-10">{t("tu gente")}</span>
              <span className="absolute inset-x-0 bottom-1 -z-0 h-4 rounded-full bg-primary/40 sm:h-6" />
            </span>
            .
          </h1>
          <p className="mt-6 max-w-md text-lg text-muted-foreground">
            {t(
              "Dinos qué te interesa y afín te une automáticamente con personas que sienten lo mismo.",
            )}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/descubrir">
                {t("Empezar a descubrir ")}
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>

        <div className="relative">
          <div className="sticker-lg overflow-hidden">
            <img
              src={heroImg}
              alt={t(
                "Grupos de personas compartiendo aficiones: senderismo, música, lectura, plantas y ajedrez",
              )}
              width={1536}
              height={1024}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="sticker absolute -bottom-6 -left-4 hidden animate-float items-center gap-2 px-4 py-3 sm:flex">
            <span className="text-2xl">🏎️</span>
            <div className="text-sm">
              <p className="font-bold">{t("Simulación de F1")}</p>
              <p className="text-muted-foreground">{t("¡Nace el grupo!")}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-24 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-3">
          {steps.map((s, i) => (
            <div key={s.title} className="sticker p-6">
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex size-11 items-center justify-center rounded-full border-2 border-ink ${s.tone}`}
                >
                  <s.icon className="size-5" />
                </span>
                <span className="font-display text-sm font-bold text-muted-foreground">
                  0{i + 1}
                </span>
              </div>
              <h3 className="mt-4 text-2xl font-bold">{s.title}</h3>
              <p className="mt-2 text-muted-foreground">{s.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
