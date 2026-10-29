import { LanguageSelector } from "@/components/LanguageSelector";
import { getLanguage } from "@/i18n";
import { t, useLanguage } from "@/i18n";
import { LegalFooter } from "@/components/LegalLayout";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  ClientOnly,
  Outlet,
  Link,
  createRootRouteWithContext,
  redirect,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import appCss from "../styles.css?url";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/sonner";
function NotFoundComponent() {
  useLanguage();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">{t("Página no encontrada")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("La página que buscas no existe o se ha movido.")}
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("Volver al inicio")}
          </Link>
        </div>
      </div>
    </div>
  );
}
function ErrorComponent({ error, reset }: ErrorComponentProps) {
  useLanguage();
  console.error(error);
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {t("Esta página no ha cargado")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("Algo ha fallado. Prueba a recargar o vuelve al inicio.")}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("Reintentar")}
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            {t("Volver al inicio")}
          </a>
        </div>
      </div>
    </div>
  );
}
export const Route = createRootRouteWithContext<{
  queryClient: QueryClient;
}>()({
  // Phones and home-screen shortcuts sometimes open "/index" or "/index.html"; send them home.
  beforeLoad: ({ location }) => {
    if (/^\/index(\.html?)?\/?$/i.test(location.pathname)) {
      throw redirect({ to: "/", replace: true });
    }
  },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      {
        get title() {
          return t("afin3 — encuentra a tu gente");
        },
      },
      {
        name: "description",
        content: t(
          "Dinos qué te gusta y afin3 te une automáticamente a grupos de personas con tus mismos intereses.",
        ),
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=Figtree:wght@400;500;600;700&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/afin-icon-v2.png", type: "image/png", sizes: "256x256" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});
function RootShell({ children }: { children: ReactNode }) {
  useLanguage();
  return (
    <html lang={getLanguage()}>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
function RootComponent() {
  useLanguage();
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  useEffect(() => {
    let currentUser: string | null = null;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user.id ?? null;
      if (event === "INITIAL_SESSION") {
        currentUser = nextUser;
        return;
      }
      if ((event === "SIGNED_OUT" || event === "SIGNED_IN") && nextUser !== currentUser) {
        queryClient.clear();
        currentUser = nextUser;
      }
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;

      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);
  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <div className="border-b border-border bg-background px-4 py-2">
        <div className="mx-auto flex max-w-6xl justify-end">
          <LanguageSelector />
        </div>
      </div>
      {/* Browser-local locale is restored before lazy route content mounts. */}
      <ClientOnly fallback={<main className="min-h-[60vh]" aria-busy="true" />}>
        <Outlet />
      </ClientOnly>
      <LegalFooter />
      <Toaster position="top-center" />
    </QueryClientProvider>
  );
}
