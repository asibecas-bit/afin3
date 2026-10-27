import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin } from "lucide-react";
import { toast } from "sonner";
import { ZodError } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { myLocationQuery } from "@/lib/queries";
import { countries, parseLocation, type LocationDraft } from "@/lib/location";

const selectClass =
  "h-11 w-full rounded-xl border-2 border-ink bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const initial: LocationDraft = { participation: "local", country_code: "ES", region: "", city: "" };

export function LocationSettings({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const location = useQuery(myLocationQuery(userId));
  const [draft, setDraft] = useState<LocationDraft | null>(null);
  const [error, setError] = useState("");
  const saved = location.data;
  const value: LocationDraft =
    draft ??
    (saved
      ? {
          participation: saved.participation as LocationDraft["participation"],
          country_code: saved.country_code ?? "ES",
          region: saved.region ?? "",
          city: saved.city ?? "",
        }
      : initial);
  function edit(key: keyof LocationDraft, text: string) {
    setDraft(
      key === "country_code"
        ? { ...value, country_code: text, region: "", city: "" }
        : { ...value, [key]: text },
    );
    setError("");
  }
  const save = useMutation({
    mutationFn: async (remove: boolean) => {
      if (remove) {
        const { error } = await supabase
          .from("location_preferences")
          .delete()
          .eq("user_id", userId);
        if (error) throw error;
      } else {
        const payload = parseLocation(value);
        const { error } = await supabase
          .from("location_preferences")
          .upsert({ user_id: userId, ...payload }, { onConflict: "user_id" })
          .select("user_id")
          .single();
        if (error) throw error;
      }
    },
    onSuccess: async (_, remove) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["my-location", userId] }),
        qc.invalidateQueries({ queryKey: ["location-matches", userId] }),
      ]);
      setDraft(null);
      setError("");
      toast.success(remove ? "Ubicación y preferencias eliminadas" : "Preferencias guardadas");
    },
    onError: (e) =>
      setError(
        e instanceof ZodError
          ? (e.issues[0]?.message ?? "Comprueba los campos.")
          : "No se pudo guardar. Inténtalo de nuevo.",
      ),
  });
  return (
    <section className="sticker mt-6 p-6" aria-labelledby="location-title">
      <h2 id="location-title" className="flex items-center gap-2 text-2xl font-bold">
        <MapPin aria-hidden /> Tu ubicación
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Encuentra intereses con otras personas de tu ciudad o participa online. Es opcional: puedes
        seguir usando afín sin indicar ubicación.
      </p>
      {location.isPending ? (
        <p role="status" className="mt-4">
          Cargando preferencias…
        </p>
      ) : location.isError ? (
        <div role="alert" className="mt-4">
          <p>No se pudieron cargar tus preferencias.</p>
          <Button onClick={() => location.refetch()} variant="outline">
            Reintentar
          </Button>
        </div>
      ) : (
        <form
          className="mt-5 grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(false);
          }}
        >
          <fieldset disabled={save.isPending} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="participation">¿Cómo quieres participar?</Label>
              <select
                id="participation"
                className={selectClass}
                value={value.participation}
                onChange={(e) => edit("participation", e.target.value)}
              >
                <option value="local">Presencial, en mi ciudad</option>
                <option value="online">Solo online</option>
                <option value="both">Presencial y online</option>
              </select>
            </div>
            {value.participation !== "online" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2 sm:col-span-2">
                  <Label htmlFor="location-country">País</Label>
                  <select
                    id="location-country"
                    autoComplete="country"
                    className={selectClass}
                    value={value.country_code}
                    onChange={(e) => edit("country_code", e.target.value)}
                  >
                    {countries.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="location-region">Provincia o región</Label>
                  <Input
                    id="location-region"
                    autoComplete="address-level1"
                    required
                    minLength={2}
                    maxLength={80}
                    placeholder="Ej.: Barcelona"
                    value={value.region}
                    onChange={(e) => edit("region", e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="location-city">Ciudad o municipio</Label>
                  <Input
                    id="location-city"
                    autoComplete="address-level2"
                    required
                    minLength={2}
                    maxLength={80}
                    placeholder="Ej.: Castelldefels"
                    value={value.city}
                    onChange={(e) => edit("city", e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <p className="rounded-xl bg-muted p-3 text-sm">
                Para participar solo online no guardaremos país, provincia ni ciudad.
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              No pedimos GPS ni dirección. Tu ubicación no se muestra en tu perfil: solo se usa para
              contar coincidencias por ciudad. Usa el nombre habitual de tu municipio y provincia
              para facilitar las coincidencias.
            </p>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <Button type="submit">
                {save.isPending ? "Guardando…" : "Guardar preferencias"}
              </Button>
              {saved && (
                <Button variant="outline" type="button" onClick={() => save.mutate(true)}>
                  Eliminar ubicación y preferencias
                </Button>
              )}
            </div>
          </fieldset>
        </form>
      )}
    </section>
  );
}
