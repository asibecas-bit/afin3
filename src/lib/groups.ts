import { t } from "@/i18n";
/** Minimum number of people who must like the same interest for a group to be born.
 *  Must match public.group_threshold() in the database. */
export const GROUP_THRESHOLD = 3;
export type GroupProgress = {
  likes: number;
  remaining: number;
  ready: boolean;
  percent: number;
};
export function groupProgress(likes: number, threshold = GROUP_THRESHOLD): GroupProgress {
  const safe = Math.max(0, Math.floor(likes));
  const remaining = Math.max(0, threshold - safe);
  return {
    likes: safe,
    remaining,
    ready: remaining === 0,
    percent: Math.min(100, Math.round((safe / threshold) * 100)),
  };
}
export function progressLabel(likes: number, threshold = GROUP_THRESHOLD): string {
  const p = groupProgress(likes, threshold);
  if (p.ready) return t("¡Grupo formado!");
  if (p.remaining === 1) return t("Falta 1 persona para formar el grupo");
  return t("Faltan {0} personas para formar el grupo", p.remaining);
}
const AVATAR_TONES = ["bg-primary", "bg-accent", "bg-sage", "bg-secondary"] as const;
export function avatarTone(seed: string): (typeof AVATAR_TONES)[number] {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_TONES[h % AVATAR_TONES.length] ?? "bg-accent";
}
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0];
  if (!first) return "?";
  return (first + (parts[1]?.[0] ?? "")).toUpperCase();
}
