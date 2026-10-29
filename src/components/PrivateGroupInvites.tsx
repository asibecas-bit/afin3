import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { t, useLanguage, getLocale } from "@/i18n";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
type Invitation = {
  id: string;
  created_at: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
};
export function PrivateGroupInvites({ groupId }: { groupId: string }) {
  useLanguage();
  const qc = useQueryClient();
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const admin = useQuery({
    queryKey: ["group-invite-admin", groupId],
    queryFn: async () => {
      const r = await supabase.rpc("group_invite_admin", { p_group: groupId });
      if (r.error) throw r.error;
      return r.data;
    },
  });
  const invitations = useQuery({
    queryKey: ["group-invitations", groupId],
    enabled: admin.data === true,
    refetchInterval: 30_000,
    queryFn: async () => {
      const r = await supabase.rpc("group_invitations", { p_group: groupId });
      if (r.error) throw r.error;
      return r.data as unknown as Invitation[];
    },
  });
  const generate = useMutation({
    mutationFn: async () => {
      const r = await supabase.rpc("create_group_invitation", { p_group: groupId });
      if (r.error) throw r.error;
      const result = r.data as unknown as { token: string };
      if (!/^[a-f0-9]{64}$/.test(result.token)) throw new Error();
      return result;
    },
    onSuccess: async (result) => {
      setLink(new URL(`/invitacion?codigo=${result.token}`, window.location.origin).href);
      setCopied(false);
      await qc.invalidateQueries({ queryKey: ["group-invitations", groupId] });
    },
  });
  const revoke = useMutation({
    mutationFn: async (id: string) => {
      const r = await supabase.rpc("revoke_group_invitation", { p_id: id });
      if (r.error) throw r.error;
    },
    onSuccess: async () => {
      setLink("");
      await qc.invalidateQueries({ queryKey: ["group-invitations", groupId] });
    },
  });
  if (!admin.data)
    return (
      <p className="mt-3 text-sm text-muted-foreground">
        {t("Solo el administrador del grupo puede crear invitaciones.")}
      </p>
    );
  return (
    <section className="sticker my-6 p-5">
      <h2 className="text-xl font-bold">{t("Invitaciones del grupo privado")}</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {t(
          "Cada enlace permite una entrada y caduca en 7 días. Quien lo reciba tendrá que entrar en afin3 y aceptar la invitación. Puedes anularlo antes de que se utilice.",
        )}
      </p>
      <Button className="mt-4" onClick={() => generate.mutate()} disabled={generate.isPending}>
        {generate.isPending ? t("Creando invitación…") : t("Crear invitación de un solo uso")}
      </Button>
      {link && (
        <div className="mt-4 grid gap-2">
          <Input
            value={link}
            readOnly
            aria-label={t("Enlace de invitación privada")}
            onFocus={(e) => e.target.select()}
          />
          <Button
            variant="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? t("Enlace copiado") : t("Copiar enlace")}
          </Button>
          <p className="text-xs text-muted-foreground">
            {t(
              "Comparte este enlace solo con la persona que quieras invitar. También puedes seleccionarlo y copiarlo manualmente.",
            )}
          </p>
        </div>
      )}
      {(generate.isError || revoke.isError || invitations.isError) && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {t(
            "No se pudo gestionar la invitación. Reinténtalo o anula invitaciones pendientes si has llegado al límite.",
          )}
        </p>
      )}
      {(invitations.data ?? []).length > 0 && (
        <ul className="mt-4 grid gap-2">
          {invitations.data!.map((inv) => {
            const expired = new Date(inv.expires_at).getTime() <= Date.now();
            return (
              <li
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-sm"
              >
                <span>
                  {new Date(inv.created_at).toLocaleString(getLocale())} ·{" "}
                  {inv.revoked_at
                    ? t("Anulada")
                    : inv.accepted_at
                      ? t("Utilizada")
                      : expired
                        ? t("Caducada")
                        : t("Pendiente")}
                </span>
                {!inv.revoked_at && !inv.accepted_at && !expired && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={revoke.isPending}
                    onClick={() => revoke.mutate(inv.id)}
                  >
                    {t("Anular invitación")}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
