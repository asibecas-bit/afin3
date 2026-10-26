export const plans = [
  {
    id: "free",
    name: "Gratuita",
    price: "0 €",
    description: "Encuentra tu gente y comparte tus aficiones.",
    features: [
      "Descubrir intereses",
      "Unirte a grupos por intereses compartidos",
      "Conversar en los chats de tus grupos",
    ],
    available: true,
  },
  {
    id: "pro",
    name: "Pro",
    price: "Por definir",
    description: "Estamos preparando el siguiente paso para afín.",
    features: ["Ventajas y condiciones pendientes de definir"],
    available: false,
  },
  {
    id: "premium",
    name: "Premium",
    price: "Por definir",
    description: "Una nueva opción que llegará más adelante.",
    features: ["Ventajas y condiciones pendientes de definir"],
    available: false,
  },
] as const;

export type PlanId = (typeof plans)[number]["id"];

/** Fail closed: an unrecognised or inactive paid subscription grants no paid access. */
export function effectivePlan(plan: string, status: string): PlanId {
  return status === "active" && (plan === "pro" || plan === "premium") ? plan : "free";
}
