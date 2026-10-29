import { t, useLanguage } from "@/i18n";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, Sparkles, Users } from "lucide-react";
import { PersonAvatar } from "./Avatar";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "@/components/NotificationBell";
import { Logo } from "@/components/Logo";
export function AppHeader({ userId }: { userId: string }) {
  useLanguage();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const profile = useQuery({
    queryKey: ["my-profile", userId],
    queryFn: async () => {
      const result = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", userId)
        .single();
      if (result.error) throw result.error;
      return result.data;
    },
  });
  const name = profile.data?.display_name || t("Mi cuenta");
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
        <Link to="/" aria-label={t("Ir a la portada de afin3")} className="shrink-0">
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
            <PersonAvatar id={userId} name={name} className="size-7 text-[10px]" />
            <span className="hidden max-w-28 truncate sm:inline">{name}</span>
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
