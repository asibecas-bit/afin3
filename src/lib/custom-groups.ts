import { countryLabel } from "@/i18n";
import { t } from "@/i18n";
import { z } from "zod";
import { parseLocation, type LocationDraft } from "@/lib/location";
import { countries } from "@/lib/countries";
export type CustomGroupDraft = LocationDraft & {
  name: string;
  description: string;
  category: string;
};
export function parseCustomGroup(draft: CustomGroupDraft) {
  const fields = z
    .object({
      name: z
        .string()
        .trim()
        .min(3, t("El nombre debe tener entre 3 y 80 caracteres."))
        .max(80, t("El nombre debe tener entre 3 y 80 caracteres.")),
      description: z
        .string()
        .trim()
        .min(10, t("Describe el grupo con entre 10 y 500 caracteres."))
        .max(500, t("Describe el grupo con entre 10 y 500 caracteres.")),
      category: z
        .string()
        .trim()
        .min(2, t("Escribe una categoría de entre 2 y 40 caracteres."))
        .max(40, t("Escribe una categoría de entre 2 y 40 caracteres.")),
    })
    .parse(draft);
  const place = parseLocation(draft);
  return {
    p_name: fields.name,
    p_description: fields.description,
    p_category: fields.category,
    p_mode: place.participation,
    p_country_code: place.country_code,
    p_region: place.region,
    p_city: place.city,
  };
}
export function groupMeetingLabel(group: {
  meeting_mode: string;
  city: string | null;
  region: string | null;
  country_code: string | null;
}) {
  if (group.meeting_mode === "anywhere") return t("Grupo sin zona definida");
  if (group.meeting_mode === "online") return t("Online");
  const country = group.country_code ? countryLabel(group.country_code) : "";
  return `${group.meeting_mode === "both" ? t("Presencial y online") : t("Presencial")} · ${group.city}, ${group.region} (${country})`;
}
export { newRequestId as newGroupRequestId } from "./ids";
