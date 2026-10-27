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

/** Secure v4 UUID, including HTTP development previews where randomUUID is unavailable. */
export function newGroupRequestId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
