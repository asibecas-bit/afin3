import { t } from "@/i18n";
import { z } from "zod";
import { countries } from "./countries";
export { countries };
const codes = countries.map((c) => c.code);
const place = z
  .string()
  .trim()
  .min(2, "Escribe al menos 2 caracteres.")
  .max(80, "Máximo 80 caracteres.")
  .transform((v) => v.replace(/\s+/g, " "));
export type LocationDraft = {
  participation: "local" | "online" | "both";
  country_code: string;
  region: string;
  city: string;
};
export function parseLocation(draft: LocationDraft) {
  // Keep the inferred database payload narrow, including explicit NULLs for online-only.
  if (draft.participation === "online")
    return { participation: "online", country_code: null, region: null, city: null };
  const country_code = z
    .string()
    .refine((c) => codes.includes(c), t("Selecciona un país."))
    .parse(draft.country_code);
  return {
    participation: draft.participation,
    country_code,
    region: place.parse(draft.region),
    city: place.parse(draft.city),
  };
}
