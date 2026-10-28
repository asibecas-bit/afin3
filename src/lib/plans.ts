import { getLocale } from "@/i18n";
import { t } from "@/i18n";
export const plans = [
  {
    id: "free",
    get name() {
      return t("Gratuita");
    },
    monthlyCents: 0,
    yearlyCents: 0,
    groupLimit: 3,
    get description() {
      return t("Empieza a encontrar tu gente.");
    },
    get features() {
      return [
        t("Crear o participar en hasta 3 grupos"),
        t("Descubrir intereses"),
        t("Chat en todos tus grupos"),
      ];
    },
    available: true,
  },
  {
    id: "pro",
    get name() {
      return t("Pro");
    },
    monthlyCents: 100,
    yearlyCents: 1000,
    groupLimit: 5,
    get description() {
      return t("Más grupos para compartir tus aficiones.");
    },
    get features() {
      return [
        t("Crear o participar en hasta 5 grupos"),
        t("Descubrir intereses"),
        t("Chat en todos tus grupos"),
      ];
    },
    available: false,
  },
  {
    id: "premium",
    get name() {
      return t("Premium");
    },
    monthlyCents: 300,
    yearlyCents: 3000,
    groupLimit: null,
    get description() {
      return t("Un espacio para cada una de tus aficiones.");
    },
    get features() {
      return [
        t("Crear o participar en grupos ilimitados"),
        t("Descubrir intereses"),
        t("Chat en todos tus grupos"),
      ];
    },
    available: false,
  },
] as const;
export type BillingPeriod = "monthly" | "yearly";
export function formatPlanPrice(cents: number) {
  return new Intl.NumberFormat(getLocale(), {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}
export const GROUP_LIMIT_MESSAGE =
  "Has alcanzado el límite de grupos de tu plan. Sal de un grupo o retira un interés en formación desde Mis grupos para liberar una plaza.";
export function reactionErrorMessage(error: unknown, fallback: string) {
  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    error.message === "AFIN_GROUP_BANNED"
  )
    return t("Tu acceso a este grupo ha sido restringido por moderación.");
  return error &&
    typeof error === "object" &&
    "message" in error &&
    error.message === "AFIN_GROUP_LIMIT"
    ? GROUP_LIMIT_MESSAGE
    : fallback;
}
export type PlanId = (typeof plans)[number]["id"];
/** Fail closed: an unrecognised or inactive paid subscription grants no paid access. */
export function effectivePlan(plan: string, status: string): PlanId {
  return status === "active" && (plan === "pro" || plan === "premium") ? plan : "free";
}
