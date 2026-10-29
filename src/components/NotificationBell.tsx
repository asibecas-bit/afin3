import { t, useLanguage } from "@/i18n";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { unreadNotificationsQuery } from "@/lib/notifications";
export function NotificationBell({ userId }: { userId: string }) {
  useLanguage();
  const qc = useQueryClient();
  const unread = useQuery(unreadNotificationsQuery(userId));
  useEffect(() => {
    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `recipient_id=eq.${userId}`,
        },
        () => {
          qc.invalidateQueries({ queryKey: ["notifications-unread", userId] });
          qc.invalidateQueries({ queryKey: ["notifications", userId] });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, qc]);
  return (
    <Link
      to="/notificaciones"
      aria-label={
        unread.isError
          ? t("Notificaciones: no se pudo consultar el contador")
          : t("Notificaciones") + (unread.data ? t(", {0} sin leer", unread.data) : "") + ""
      }
      className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      activeProps={{ className: "bg-accent" }}
    >
      <Bell className="size-5" aria-hidden />
      {Boolean(unread.data) && (
        <span
          aria-hidden
          className="absolute -right-1 -top-1 rounded-full border-2 border-ink bg-primary px-1 text-[10px] font-bold text-primary-foreground"
        >
          {unread.data! > 99 ? "99+" : unread.data}
        </span>
      )}
      {unread.isError && (
        <span aria-hidden className="absolute right-0 top-0 font-bold">
          !
        </span>
      )}
    </Link>
  );
}
