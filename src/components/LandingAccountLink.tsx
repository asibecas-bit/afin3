import { t, useLanguage } from "@/i18n";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { PersonAvatar } from "@/components/Avatar";
export function LandingAccountLink() {
  useLanguage();
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let active = true,
      receivedAuthEvent = false;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      receivedAuthEvent = true;
      if (active) setUserId(session?.user.id ?? null);
    });
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (active && !receivedAuthEvent) setUserId(data.user?.id ?? null);
      })
      .catch(() => {
        if (active && !receivedAuthEvent) setUserId(null);
      });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);
  const profile = useQuery({
    queryKey: ["my-profile", userId ?? "guest"],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", userId!)
        .single();
      if (error) throw error;
      return data;
    },
  });
  if (userId === undefined)
    return (
      <Button variant="outline" size="sm" disabled aria-label={t("Comprobando sesión")}>
        …
      </Button>
    );
  if (!userId)
    return (
      <Button asChild variant="outline" size="sm">
        <Link to="/auth">{t("Entrar")}</Link>
      </Button>
    );
  const name = profile.data?.display_name?.trim() || t("Mi cuenta");
  return (
    <Button asChild variant="outline" size="sm" className="max-w-[40vw] sm:max-w-52">
      <Link to="/cuenta" title={name}>
        <PersonAvatar id={userId} name={name} className="size-6 text-[10px]" />
        <span className="truncate">{name}</span>
      </Link>
    </Button>
  );
}
