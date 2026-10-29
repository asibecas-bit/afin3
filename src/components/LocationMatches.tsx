import { topicText } from "@/i18n";
import { t, useLanguage } from "@/i18n";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { interestsQuery, locationMatchesQuery, myLocationQuery } from "@/lib/queries";
export function LocationMatches({ userId }: { userId: string }) {
  useLanguage();
  const location = useQuery(myLocationQuery(userId));
  const matches = useQuery({ ...locationMatchesQuery(userId), enabled: Boolean(location.data) });
  const interests = useQuery(interestsQuery);
  const pref = location.data;
  const byId = new Map(interests.data?.map((i) => [i.id, i]));
  const rows = (matches.data ?? [])
    .filter((r) => r.local_people > 0 || r.online_people > 0)
    .sort((a, b) => b.local_people - a.local_people || b.online_people - a.online_people);
  const failed = location.isError || (Boolean(pref) && (matches.isError || interests.isError));
  return (
    <section className="sticker p-5" aria-labelledby="location-matches-title">
      <h2 id="location-matches-title" className="flex items-center gap-2 text-xl font-extrabold">
        {pref?.participation === "online" ? <Globe aria-hidden /> : <MapPin aria-hidden />}{" "}
        {t("Encuentra tu gente")}
      </h2>
      {location.isPending ? (
        <p role="status" className="mt-3">
          {t("Cargando ubicación…")}
        </p>
      ) : failed ? (
        <div className="mt-3" role="alert">
          <p>{t("No se pudieron cargar las coincidencias.")}</p>
          <Button
            variant="outline"
            onClick={() => {
              location.refetch();
              matches.refetch();
              interests.refetch();
            }}
          >
            {t("Reintentar")}
          </Button>
        </div>
      ) : !pref ? (
        <div className="mt-3 grid gap-3">
          <p className="text-sm text-muted-foreground">
            {t(
              "Indica tu ciudad o elige participar online para encontrar intereses con otras personas.",
            )}
          </p>
          <Button asChild variant="outline">
            <Link to="/cuenta">{t("Configurar ubicación")}</Link>
          </Button>
        </div>
      ) : (
        <>
          <p className="mt-2 text-sm font-semibold">
            {pref.participation === "online"
              ? t("Coincidencias online")
              : `${pref.city}, ${pref.region}${pref.participation === "both" ? t(" · También online") : ""}`}
          </p>
          {matches.isPending || interests.isPending ? (
            <p role="status" className="mt-3">
              {t("Buscando coincidencias…")}
            </p>
          ) : rows.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              {t(
                "Todavía no hay otras personas con intereses y preferencias compatibles. Invita a alguien desde tus grupos para empezar.",
              )}
            </p>
          ) : (
            <ul className="mt-4 grid gap-3">
              {rows.map((row) => {
                const interest = byId.get(row.interest_id);
                if (!interest) return null;
                return (
                  <li key={row.interest_id}>
                    <Link
                      to="/intereses/$interestId"
                      params={{ interestId: row.interest_id }}
                      className="flex items-start gap-3 rounded-xl border-2 border-ink p-3 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="text-2xl" aria-hidden>
                        {interest.emoji}
                      </span>
                      <div>
                        <p className="font-bold">{topicText(interest, "name")}</p>
                        {row.local_people > 0 && (
                          <p className="text-sm">
                            {row.local_people}{" "}
                            {row.local_people === 1
                              ? t("otra persona en tu ciudad")
                              : t("otras personas en tu ciudad")}
                          </p>
                        )}
                        {row.online_people > 0 && (
                          <p className="text-sm">
                            {row.online_people}{" "}
                            {row.online_people === 1
                              ? t("otra persona online")
                              : t("otras personas online")}
                          </p>
                        )}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-4 text-xs text-muted-foreground">
            {t(
              "Las coincidencias no limitan quién puede unirse. Consulta la zona indicada en cada grupo.",
            )}
          </p>
          <Link to="/cuenta" className="mt-3 inline-block text-sm underline">
            {t("Cambiar ubicación o modalidad")}
          </Link>
        </>
      )}
    </section>
  );
}
