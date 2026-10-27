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
        .min(3, "El nombre debe tener entre 3 y 80 caracteres.")
        .max(80, "El nombre debe tener entre 3 y 80 caracteres."),
      description: z
        .string()
        .trim()
        .min(10, "Describe el grupo con entre 10 y 500 caracteres.")
        .max(500, "Describe el grupo con entre 10 y 500 caracteres."),
      category: z
        .string()
        .trim()
        .min(2, "Escribe una categoría de entre 2 y 40 caracteres.")
        .max(40, "Escribe una categoría de entre 2 y 40 caracteres."),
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
  if (group.meeting_mode === "anywhere") return "Grupo sin zona definida";
  if (group.meeting_mode === "online") return "Online";
  const country = countries.find((c) => c.code === group.country_code)?.name ?? group.country_code;
  return `${group.meeting_mode === "both" ? "Presencial y online" : "Presencial"} · ${group.city}, ${group.region} (${country})`;
}

export { newRequestId as newGroupRequestId } from "./ids";
