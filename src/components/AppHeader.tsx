import { t, useLanguage } from "@/i18n";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Sparkles, Users, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "@/components/NotificationBell";
import { Logo } from "@/components/Logo";
export function AppHeader({ userId }: { userId: string }) {
  useLanguage();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  const linkCls =
    "inline-flex items-center gap-2 rounded-full px-2 py-2 sm:px-4 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground";
  const activeCls = "border-2 border-ink bg-accent text-accent-foreground shadow-print-sm";
  return (
    <header className="sticky top-0 z-30 border-b-2 border-ink bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" aria-label={t("Ir a la portada de afín")} className="shrink-0">
          <Logo />
        </Link>
        <nav className="flex items-center gap-0.5 sm:gap-1">
          <Link
            to="/descubrir"
            aria-label={t("Descubrir")}
            className={linkCls}
            activeProps={{ className: activeCls }}
          >
            <Sparkles className="size-4" />
            <span className="hidden sm:inline">{t("Descubrir")}</span>
          </Link>
          <Link
            to="/grupos"
            aria-label={t("Mis grupos")}
            className={linkCls}
            activeProps={{ className: activeCls }}
            activeOptions={{ exact: false }}
          >
            <Users className="size-4" />
            <span className="hidden sm:inline">{t("Mis grupos")}</span>
          </Link>
          <Link
            to="/cuenta"
            aria-label={t("Mi cuenta")}
            className={linkCls}
            activeProps={{ className: activeCls }}
          >
            <UserRound className="size-4" />
            <span className="hidden sm:inline">{t("Mi cuenta")}</span>
          </Link>
          <NotificationBell userId={userId} />
          <Button
            variant="ghost"
            size="icon"
            onClick={handleSignOut}
            aria-label={t("Cerrar sesión")}
          >
            <LogOut />
          </Button>
        </nav>
      </div>
    </header>
  );
}
