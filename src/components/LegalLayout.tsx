import { t, useLanguage } from "@/i18n";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Logo } from "@/components/Logo";
export function LegalFooter() {
  useLanguage();
  return (
    <footer className="border-t border-border bg-background px-4 py-6">
      <nav
        aria-label={t("Información y convivencia")}
        className="mx-auto flex max-w-5xl flex-wrap justify-center gap-x-6 gap-y-3 text-sm"
      >
        <Link className="underline underline-offset-4" to="/privacidad">
          {t("Privacidad")}
        </Link>
        <Link className="underline underline-offset-4" to="/normas">
          {t("Normas de convivencia")}
        </Link>
        <Link className="underline underline-offset-4" to="/cuenta">
          {t("Mi cuenta")}
        </Link>
        <a className="underline underline-offset-4" href="mailto:afin3@afin3.com">
          {t("Privacidad y soporte")}
        </a>
      </nav>
    </footer>
  );
}
export function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  useLanguage();
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <Link to="/" aria-label={t("Ir a la portada de afin3")}>
        <Logo />
      </Link>
      <h1 className="mt-8 text-3xl font-extrabold sm:text-4xl">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("Versión de trabajo · 29 de octubre de 2026")}
      </p>
      <div className="mt-8 grid gap-7 text-sm leading-relaxed sm:text-base">{children}</div>
    </main>
  );
}
export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  useLanguage();
  return (
    <section className="sticker p-5 sm:p-6">
      <h2 className="mb-3 text-xl font-bold">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}
