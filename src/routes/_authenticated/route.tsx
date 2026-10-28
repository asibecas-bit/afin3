import { useLanguage } from "@/i18n";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader } from "@/components/AppHeader";
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      throw redirect({ to: "/auth", search: { redirect: location.href } });
    }
    return { user: data.user };
  },
  component: AuthenticatedLayout,
});
function AuthenticatedLayout() {
  useLanguage();
  const { user } = Route.useRouteContext();
  return (
    <div className="min-h-screen">
      <AppHeader userId={user.id} />
      <main className="mx-auto w-full max-w-5xl px-4 pb-10 pt-4 sm:px-6 sm:pb-20 sm:pt-6">
        <Outlet />
      </main>
    </div>
  );
}
