import { t, useLanguage } from "@/i18n";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Logo } from "@/components/Logo";
const footerLinkCls =
  "rounded-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="mb-3 font-display text-xs font-bold uppercase tracking-widest text-foreground">
        {title}
      </h2>
      <ul className="grid gap-2 text-sm">{children}</ul>
    </div>
  );
}

export function LegalFooter() {
  useLanguage();
  const year = new Date().getFullYear();
  return (
    <footer className="mt-12 border-t-2 border-ink bg-secondary text-secondary-foreground">
      <div className="mx-auto grid max-w-5xl gap-10 px-4 py-10 sm:px-6 md:grid-cols-[1.2fr_3fr]">
        <div className="max-w-xs">
          <Link
            to="/"
            aria-label={t("Ir a la portada de afin3")}
            className="inline-block rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <Logo />
          </Link>
          <p className="mt-3 text-sm text-muted-foreground">
            {t("Grupos que nacen solos a partir de lo que te gusta.")}
          </p>
        </div>
        <nav
          aria-label={t("Información y convivencia")}
          className="grid grid-cols-2 gap-8 sm:grid-cols-3"
        >
          <FooterColumn title={t("Explorar")}>
            <li>
              <Link className={footerLinkCls} to="/descubrir">
                {t("Descubrir")}
              </Link>
            </li>
            <li>
              <Link className={footerLinkCls} to="/grupos">
                {t("Mis grupos")}
              </Link>
            </li>
            <li>
              <Link className={footerLinkCls} to="/planes">
                {t("Planes")}
              </Link>
            </li>
          </FooterColumn>
          <FooterColumn title={t("Comunidad")}>
            <li>
              <Link className={footerLinkCls} to="/normas">
                {t("Normas de convivencia")}
              </Link>
            </li>
            <li>
              <Link className={footerLinkCls} to="/privacidad">
                {t("Privacidad")}
              </Link>
            </li>
          </FooterColumn>
          <FooterColumn title={t("Ayuda")}>
            <li>
              <Link className={footerLinkCls} to="/cuenta">
                {t("Mi cuenta")}
              </Link>
            </li>
            <li>
              <a className={footerLinkCls} href="mailto:afin3@afin3.com">
                {t("Privacidad y soporte")}
              </a>
            </li>
          </FooterColumn>
        </nav>
      </div>
      <div className="border-t border-ink/20">
        <p className="mx-auto max-w-5xl px-4 py-4 text-xs text-muted-foreground sm:px-6">
          © {year} afin3
        </p>
      </div>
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
