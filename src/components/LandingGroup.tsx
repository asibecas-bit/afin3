import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { t, useLanguage } from "@/i18n";

export function LandingGroup() {
  useLanguage();
  const { data: groups = [] } = useQuery({
    queryKey: ["landing-groups"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("landing_groups")
        .select("id, name, emoji, slug, created_at")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(8);
      if (error) throw error;
      return data;
    },
    refetchInterval: 15_000,
    refetchOnWindowFocus: "always",
    retry: 1,
  });
  const [selected, setSelected] = useState({ newest: "", index: 0 });
  const newest = groups[0]?.id ?? "";
  // A newly created group takes priority as soon as the catalog refreshes.
  const index = selected.newest === newest ? selected.index % Math.max(groups.length, 1) : 0;
  useEffect(() => {
    if (groups.length < 2) return;
    const timer = window.setInterval(() => {
      setSelected((previous) => ({
        newest,
        index: previous.newest === newest ? (previous.index + 1) % groups.length : 1,
      }));
    }, 6_000);
    return () => window.clearInterval(timer);
  }, [newest, groups.length]);
  const group = groups[index];
  if (!group) return null;
  return (
    <Link
      to="/grupos/$groupId"
      params={{ groupId: group.id }}
      className="sticker absolute -bottom-6 left-2 flex max-w-[calc(100%-1rem)] items-center gap-2 px-4 py-3 motion-safe:animate-float sm:-left-4 sm:max-w-sm"
    >
      <span className="shrink-0 text-2xl" aria-hidden="true">
        {group.emoji}
      </span>
      <div className="min-w-0 text-sm">
        <p className="break-words font-bold">
          {group.slug.startsWith("grupo-") ? group.name : t(group.name)}
        </p>
        <p className="text-muted-foreground">
          {index === 0 ? t("Último grupo creado") : t("Descubre este grupo")}
        </p>
      </div>
    </Link>
  );
}
