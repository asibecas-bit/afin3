import { useEffect } from "react";
import { useRouter } from "@tanstack/react-router";
import {
  getLanguage,
  initializeLanguage,
  setLanguage,
  t,
  useLanguage,
  type Language,
} from "@/i18n";
export function LanguageSelector() {
  const language = useLanguage();
  const router = useRouter();
  useEffect(() => {
    initializeLanguage();
    const listener = (event: StorageEvent) => {
      if (event.key === "afin-language" && event.newValue !== getLanguage()) initializeLanguage();
    };
    window.addEventListener("storage", listener);
    return () => window.removeEventListener("storage", listener);
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    router.invalidate();
  }, [language, router]);
  return (
    <label className="inline-flex items-center gap-2 text-sm font-semibold">
      <span aria-hidden>🌐</span>
      <span className="sr-only">{t("Idioma")}</span>
      <select
        aria-label={t("Cambiar idioma")}
        className="max-w-36 rounded-full border-2 border-ink bg-background px-2 py-1 text-sm"
        value={language}
        onChange={(e) => {
          setLanguage(e.target.value as Language);
        }}
      >
        <option value="es" lang="es">
          Castellano
        </option>
        <option value="ca" lang="ca">
          Català
        </option>
        <option value="en" lang="en">
          English
        </option>
      </select>
    </label>
  );
}
