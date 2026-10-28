import { DeleteAccount } from "@/components/DeleteAccount";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { effectivePlan, plans } from "@/lib/plans";
import { mySubscriptionQuery } from "@/lib/queries";
import { ModerationLink } from "@/components/ModerationLink";
import { LocationSettings } from "@/components/LocationSettings";
import { GroupAllowance } from "@/components/GroupAllowance";

import { ProfileIntroduction } from "@/components/ProfileIntroduction";

export const Route = createFileRoute("/_authenticated/cuenta")({
  head: () => ({ meta: [{ title: "Mi cuenta — afín" }] }),
  component: AccountPage,
});

function AccountPage() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const [name, setName] = useState<string | null>(null);
  const profile = useQuery({
    queryKey: ["my-profile", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", user.id)
        .single();
      if (error) throw error;
      return data;
    },
  });
  const subscription = useQuery(mySubscriptionQuery(user.id));
  const save = useMutation({
    mutationFn: async () => {
      const value = (name ?? profile.data?.display_name ?? "").trim();
      if (value.length < 1 || value.length > 40)
        throw new Error("Introduce un nombre de entre 1 y 40 caracteres.");
      const { error } = await supabase
        .from("profiles")
        .update({ display_name: value })
        .eq("id", user.id)
        .select("id")
        .single();
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["my-profile", user.id] }),
        qc.invalidateQueries({ queryKey: ["group-members"] }),
      ]);
      setName(null);
      toast.success("Nombre actualizado");
    },
    onError: () =>
      toast.error("No se pudo guardar el nombre. Comprueba el campo e inténtalo de nuevo."),
  });
  const plan = subscription.data
    ? plans.find((p) => p.id === effectivePlan(subscription.data.plan, subscription.data.status))
    : undefined;
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-4xl font-extrabold">Mi cuenta</h1>
      <p className="mt-2 text-muted-foreground">Tu perfil y tu plan, en un mismo sitio.</p>
      <section className="sticker mt-8 p-6">
        <h2 className="text-2xl font-bold">Tu perfil</h2>
        {profile.isPending ? (
          <p role="status" className="mt-4">
            Cargando perfil…
          </p>
        ) : profile.isError ? (
          <div role="alert" className="mt-4">
            <p>No se pudo cargar tu perfil.</p>
            <Button variant="outline" onClick={() => profile.refetch()}>
              Reintentar
            </Button>
          </div>
        ) : (
          <form
            className="mt-5 grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <div className="grid gap-2">
              <Label htmlFor="account-name">Nombre</Label>
              <Input
                id="account-name"
                required
                maxLength={40}
                value={name ?? profile.data.display_name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
              />
            </div>
            <div>
              <p className="text-sm font-semibold">Email</p>
              <p className="mt-1 break-all text-muted-foreground">
                {user.email ?? "No disponible"}
              </p>
            </div>
            <Button
              disabled={save.isPending || !(name ?? profile.data.display_name).trim()}
              type="submit"
            >
              {save.isPending ? "Guardando…" : "Guardar nombre"}
            </Button>
          </form>
        )}
      </section>
      <section className="sticker mt-6 grid gap-4 p-6">
        <h2 className="text-2xl font-bold">Seguridad y convivencia</h2>
        <p className="text-sm text-muted-foreground">
          Gestiona tus bloqueos y consulta el estado de tus denuncias.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline">
            <Link to="/seguridad">Bloqueos y denuncias</Link>
          </Button>
          <ModerationLink userId={user.id} />
        </div>
      </section>
      <ProfileIntroduction userId={user.id} />
      <LocationSettings userId={user.id} />
      <section className="sticker mt-6 p-6">
        <h2 className="text-2xl font-bold">Tu plan</h2>
        {subscription.isPending ? (
          <p role="status" className="mt-4">
            Consultando tu plan…
          </p>
        ) : subscription.isError ? (
          <div role="alert" className="mt-4">
            <p>No se pudo consultar tu plan. Inténtalo de nuevo más tarde.</p>
            <Button className="mt-3" variant="outline" onClick={() => subscription.refetch()}>
              Reintentar
            </Button>
          </div>
        ) : (
          <p className="mt-4 text-xl font-bold">{plan?.name}</p>
        )}
        <div className="mt-4">
          <GroupAllowance userId={user.id} />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Pro: 1 € al mes o 10 € al año. Premium: 3 € al mes o 30 € al año. La contratación de estos
          planes estará disponible próximamente.
        </p>
        <Button asChild variant="outline" className="mt-5">
          <Link to="/planes">Ver planes</Link>
        </Button>
      </section>
      <section className="sticker mt-6 p-6">
        <h2 className="text-2xl font-bold">Información y convivencia</h2>
        <div className="mt-4 flex flex-wrap gap-4">
          <Link className="underline" to="/privacidad">
            Privacidad (borrador)
          </Link>
          <Link className="underline" to="/normas">
            Normas de convivencia
          </Link>
        </div>
      </section>
      <DeleteAccount />
    </div>
  );
}
