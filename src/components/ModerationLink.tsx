import { t, useLanguage } from "@/i18n";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { moderationAccessQuery } from "@/lib/safety";
export function ModerationLink({ userId, groupId }: { userId: string; groupId?: string }) {
  useLanguage();
  const access = useQuery(moderationAccessQuery(userId, groupId));
  if (!access.data) return null;
  return (
    <Button asChild size="sm" variant="outline">
      <Link to="/moderacion">
        <ShieldCheck aria-hidden />
        {t(" Revisar denuncias")}
      </Link>
    </Button>
  );
}
