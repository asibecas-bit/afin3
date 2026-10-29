import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { t, useLanguage } from "@/i18n";
import { adminAccessQuery } from "@/lib/admin";
import { Button } from "./ui/button";
export function AdminLink({ userId }: { userId: string }) {
  useLanguage();
  const access = useQuery(adminAccessQuery(userId));
  return access.data ? (
    <Button asChild variant="outline">
      <Link to="/administracion">{t("Administración de afin3")}</Link>
    </Button>
  ) : null;
}
