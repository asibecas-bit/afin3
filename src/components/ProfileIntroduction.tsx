import { t, useLanguage } from "@/i18n";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { profileOptions, profileLabels, emptyIntroduction, type Introduction } from "@/lib/profile";
const fields = Object.keys(profileOptions) as (keyof Introduction)[];
export function IntroductionSummary({ value }: { value: Introduction }) {
  useLanguage();
  const hasContent = fields.some((key) => value[key]?.length);
  if (!hasContent)
    return (
      <p className="text-sm text-muted-foreground">{t("Aún no ha añadido su presentación.")}</p>
    );
  return (
    <dl className="grid gap-5">
      {fields.map((key) => (
        <div key={key}>
          <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            {t(profileLabels[key])}
          </dt>
          <dd className="mt-2 flex flex-wrap gap-2">
            {value[key]?.length ? (
              value[key].map((item) => (
                <span
                  key={t(item)}
                  className="rounded-full border border-border bg-secondary px-3 py-1 text-sm"
                >
                  {t(item)}
                </span>
              ))
            ) : (
              <span className="text-sm text-muted-foreground">{t("Sin indicar")}</span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
export function ProfileIntroduction({ userId }: { userId: string }) {
  useLanguage();
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Introduction | null>(null);
  const profile = useQuery({
    queryKey: ["profile-introduction", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("looking_for,interest_tags,availability")
        .eq("id", userId)
        .single();
      if (error) throw error;
      return data;
    },
  });
  const value = draft ?? profile.data ?? emptyIntroduction;
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("profiles")
        .update(value)
        .eq("id", userId)
        .select("id")
        .single();
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["profile-introduction", userId] }),
        qc.invalidateQueries({ queryKey: ["group-members"] }),
      ]);
      setDraft(null);
      toast.success(t("Presentación guardada"));
    },
  });
  return (
    <section className="sticker mt-6 p-6">
      <h2 className="text-2xl font-bold">{t("Tu presentación breve")}</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {t(
          "Cuenta qué te apetece compartir. Es opcional y solo la ven quienes comparten grupo contigo. No incluye tu correo, teléfono ni enlaces.",
        )}
      </p>
      {profile.isPending ? (
        <p role="status" className="mt-4">
          {t("Cargando presentación…")}
        </p>
      ) : profile.isError ? (
        <div role="alert" className="mt-4">
          {t("No se pudo cargar tu presentación.")}{" "}
          <Button variant="outline" onClick={() => profile.refetch()}>
            {t("Reintentar")}
          </Button>
        </div>
      ) : (
        <form
          className="mt-6 grid gap-6"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          {fields.map((key) => (
            <fieldset disabled={save.isPending} key={key}>
              <legend className="font-bold">
                {t(profileLabels[key])}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  {t("(hasta {0})", Math.min(8, profileOptions[key].length))}
                </span>
              </legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {profileOptions[key].map((option) => (
                  <label
                    key={t(option)}
                    className={`flex cursor-pointer items-center gap-2 rounded-2xl border px-3 py-2 text-sm ${value[key].includes(option) ? "border-foreground bg-secondary" : "border-border"}`}
                  >
                    <input
                      type="checkbox"
                      checked={value[key].includes(option)}
                      disabled={
                        !value[key].includes(option) &&
                        value[key].length >= Math.min(8, profileOptions[key].length)
                      }
                      onChange={() => {
                        setDraft({
                          ...value,
                          [key]: value[key].includes(option)
                            ? value[key].filter((v) => v !== option)
                            : [...value[key], option],
                        });
                        save.reset();
                      }}
                    />
                    {t(option)}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <p className="text-xs text-muted-foreground">
            {t(
              "Estos intereses son los que decides mostrar: no publican tus temas marcados ni te unen a grupos. La disponibilidad es orientativa, no un calendario.",
            )}
          </p>
          <div className="rounded-2xl bg-muted/50 p-4">
            <h3 className="mb-4 font-bold">{t("Así se verá")}</h3>
            <IntroductionSummary value={value} />
          </div>
          {save.isError && (
            <p role="alert" className="text-sm text-destructive">
              {t(
                "No se ha guardado la presentación. Tus cambios siguen aquí; vuelve a intentarlo.",
              )}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={save.isPending || !draft}>
              {save.isPending ? t("Guardando…") : t("Guardar presentación")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={save.isPending}
              onClick={() => {
                setDraft({ ...emptyIntroduction });
                save.reset();
              }}
            >
              {t("Vaciar selección")}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            {t("Para retirar tu presentación, vacía la selección y guarda.")}
          </p>
        </form>
      )}
    </section>
  );
}
export function MemberIntroduction({
  profile,
}: {
  profile: Introduction & {
    display_name: string;
  };
}) {
  useLanguage();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="link"
          className="h-auto p-0 text-xs"
          aria-label={t("Ver presentación de {0}", profile.display_name)}
        >
          {t("Ver presentación")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{profile.display_name}</DialogTitle>
          <DialogDescription>
            {t("Presentación compartida con sus compañeros de grupo, sin datos de contacto.")}
          </DialogDescription>
        </DialogHeader>
        <IntroductionSummary value={profile} />
      </DialogContent>
    </Dialog>
  );
}
