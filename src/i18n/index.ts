import { useSyncExternalStore } from "react";
import catalogData from "./catalog.json";
export type Language = "es" | "ca" | "en";
const catalog: Record<string, { ca: string; en: string }> = catalogData;
let language: Language = "es";
const listeners = new Set<() => void>();
const storageKey = "afin-language";
const valid = (value: unknown): value is Language =>
  value === "es" || value === "ca" || value === "en";
export function getLanguage(): Language {
  return language;
}
export function getLocale() {
  return language === "ca" ? "ca-ES" : language === "en" ? "en-GB" : "es-ES";
}
export function setLanguage(next: Language) {
  if (!valid(next) || typeof window === "undefined") return;
  language = next;
  try {
    localStorage.setItem(storageKey, next);
  } catch {
    /* The preference still works without storage. */
  }
  document.documentElement.lang = next;
  listeners.forEach((listener) => listener());
}
export function initializeLanguage() {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(storageKey);
  } catch {
    /* Storage is optional. */
  }
  const browser = navigator.language.toLowerCase().split("-")[0];
  setLanguage(valid(saved) ? saved : valid(browser) ? browser : "es");
}
export function useLanguage() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getLanguage,
    () => "es" as Language,
  );
}
export function translate(source: string, locale: Language, ...values: unknown[]): string {
  const key = source.replace(/\s+/g, " ").trim();
  const translated = locale === "es" ? undefined : catalog[key]?.[locale];
  const text =
    translated === undefined
      ? source
      : (source.match(/^\s*/)?.[0] ?? "") + translated + (source.match(/\s*$/)?.[0] ?? "");
  return text.replace(/\{(\d+)\}/g, (match, index) =>
    Number(index) < values.length ? String(values[Number(index)] ?? "") : match,
  );
}
const reverse = new Map<string, string>();
for (const [source, translations] of Object.entries(catalog)) {
  reverse.set(translations.ca, source);
  reverse.set(translations.en, source);
}
export function t(source: string, ...values: unknown[]) {
  const key = source.replace(/\s+/g, " ").trim();
  if (!catalog[key] && reverse.has(key)) {
    const canonical =
      (source.match(/^\s*/)?.[0] ?? "") + reverse.get(key) + (source.match(/\s*$/)?.[0] ?? "");
    return translate(canonical, language, ...values);
  }
  return translate(source, language, ...values);
}
export function countryLabel(code: string) {
  try {
    return new Intl.DisplayNames([getLocale()], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}
export function topicText(
  topic: { slug?: string; name: string; description: string; category: string },
  field: "name" | "description" | "category",
) {
  return topic.slug?.startsWith("grupo-") ? topic[field] : t(topic[field]);
}
export function groupText(
  group: {
    name: string;
    description?: string;
    slug?: string | undefined;
    interests?: { slug?: string | undefined } | null;
  },
  field: "name" | "description" = "name",
) {
  const value = group[field] ?? "";
  const slug = group.slug ?? group.interests?.slug;
  return slug && !slug.startsWith("grupo-") ? t(value) : value;
}
export function systemMessageText(
  content: string,
  group?: { name: string; interests?: { slug?: string } | null },
) {
  const match = content.match(
    /^¡Nace el grupo! (\d+) personas habéis coincidido en (.+)\. Presentaos 👋$/,
  );
  return match
    ? t(
        "¡Nace el grupo! {0} personas habéis coincidido en {1}. Presentaos 👋",
        match[1],
        group && match[2]?.endsWith(group.name)
          ? match[2].slice(0, -group.name.length) + groupText(group)
          : match[2],
      )
    : content;
}
