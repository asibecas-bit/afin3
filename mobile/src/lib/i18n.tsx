import { createContext, useContext, useEffect, useState, type PropsWithChildren } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import catalogData from "../shared/catalog.json";
import extras from "./translations.json";
type Language = "es" | "ca" | "en";
const catalog: Record<string, { ca: string; en: string }> = { ...catalogData, ...extras };
const Context = createContext({ language: "es" as Language, setLanguage: (_l: Language) => {} });
export function LanguageProvider({ children }: PropsWithChildren) {
  const [language, setValue] = useState<Language>("es");
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem("afin-mobile-language").then((v) => {
      if (alive && (v === "es" || v === "ca" || v === "en")) setValue(v);
    });
    return () => {
      alive = false;
    };
  }, []);
  const setLanguage = (l: Language) => {
    setValue(l);
    void AsyncStorage.setItem("afin-mobile-language", l).catch(() => {});
  };
  return <Context.Provider value={{ language, setLanguage }}>{children}</Context.Provider>;
}
export function useI18n() {
  const ctx = useContext(Context);
  return {
    ...ctx,
    t: (key: string, ...values: unknown[]) => {
      const s = ctx.language === "es" ? key : (catalog[key]?.[ctx.language] ?? key);
      return s.replace(/\{(\d+)\}/g, (m, i) =>
        Number(i) < values.length ? String(values[Number(i)] ?? "") : m,
      );
    },
    topic: (
      item: { slug?: string; name: string; description?: string },
      field: "name" | "description" = "name",
    ) => {
      const value = item[field] ?? "";
      return item.slug?.startsWith("grupo-") || ctx.language === "es"
        ? value
        : (catalog[value]?.[ctx.language] ?? value);
    },
  };
}
