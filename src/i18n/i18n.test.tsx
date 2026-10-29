import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LanguageSelector } from "@/components/LanguageSelector";
import {
  getLanguage,
  getLocale,
  initializeLanguage,
  setLanguage,
  t,
  translate,
  topicText,
  useLanguage,
  countryLabel,
  systemMessageText,
} from "./index";
import catalog from "./catalog.json";
import { profileOptions } from "@/lib/profile";
const router = vi.hoisted(() => ({ invalidate: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@tanstack/react-router", () => ({ useRouter: () => router }));
afterEach(() => {
  cleanup();
  act(() => setLanguage("es"));
  localStorage.clear();
  vi.clearAllMocks();
});
it("provides both translations for every key with the same interpolation slots", () => {
  const slots = (s: string) => [...s.matchAll(/\{\d+\}/g)].map((m) => m[0]).sort();
  for (const [es, entry] of Object.entries(catalog))
    for (const value of [entry.ca, entry.en]) {
      expect(value, es).not.toBe("");
      expect(slots(value), es).toEqual(slots(es));
    }
});
it("translates interface text and preserves interpolated user content", () => {
  expect(translate("Mis grupos", "ca")).toBe("Els meus grups");
  expect(translate("Mis grupos", "en")).toBe("My groups");
  expect(translate("Bloquear a {0}", "en", "Fotografía <usuario>")).toBe(
    "Block Fotografía <usuario>",
  );
  expect(
    topicText(
      {
        slug: "grupo-example",
        name: "Fotografía",
        description: "Mi plan personal",
        category: "Arte",
      },
      "name",
    ),
  ).toBe("Fotografía");
  act(() => setLanguage("en"));
  expect(
    topicText(
      {
        slug: "grupo-example",
        name: "Fotografía",
        description: "Mi plan personal",
        category: "Arte",
      },
      "name",
    ),
  ).toBe("Fotografía");
  expect(
    topicText(
      {
        slug: "fotografia",
        name: "Fotografía",
        description: "Paseos fotográficos y críticas constructivas.",
        category: "Creatividad",
      },
      "name",
    ),
  ).toBe("Photography");
  expect(profileOptions.interest_tags).toContain("Fotografía");
  expect(profileOptions.interest_tags as readonly string[]).not.toContain("Photography");
});
it("persists the locale, restores it and sets the document language and regional formats", () => {
  act(() => setLanguage("ca"));
  expect(localStorage.getItem("afin-language")).toBe("ca");
  expect(document.documentElement.lang).toBe("ca");
  expect(getLocale()).toBe("ca-ES");
  localStorage.setItem("afin-language", "en");
  act(() => initializeLanguage());
  expect(getLanguage()).toBe("en");
  expect(countryLabel("ES")).toBe("Spain");
  expect(
    systemMessageText(
      "¡Nace el grupo! 3 personas habéis coincidido en 📷 Fotografía. Presentaos 👋",
    ),
  ).toContain("A group is born! 3 people");
  expect(systemMessageText("Mi mensaje de usuario")).toBe("Mi mensaje de usuario");
});
function Draft() {
  useLanguage();
  const [name, setName] = useState("Fotografía al atardecer");
  return (
    <>
      <LanguageSelector />
      <h1>{t("Crear encuesta")}</h1>
      <input aria-label="draft" value={name} onChange={(e) => setName(e.target.value)} />
    </>
  );
}
it("switches visible UI without discarding a form draft", () => {
  localStorage.setItem("afin-language", "es");
  render(<Draft />);
  fireEvent.change(screen.getByLabelText("draft"), { target: { value: "Mi plan sin traducir" } });
  fireEvent.change(screen.getByRole("combobox", { name: "Cambiar idioma" }), {
    target: { value: "en" },
  });
  expect(screen.getByRole("heading", { name: "Create poll" })).toBeInTheDocument();
  expect(screen.getByLabelText("draft")).toHaveValue("Mi plan sin traducir");
  fireEvent.change(screen.getByRole("combobox", { name: "Change language" }), {
    target: { value: "ca" },
  });
  expect(screen.getByRole("heading", { name: "Crea una enquesta" })).toBeInTheDocument();
});
it("keeps language switching usable when browser storage is blocked", () => {
  const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  expect(() => setLanguage("en")).not.toThrow();
  expect(getLanguage()).toBe("en");
  spy.mockRestore();
});

it("translates catalog group names at render time while preserving custom names", async () => {
  const { groupText, translate } = await import("./index");
  expect(translate("Simulación GT3", "en")).toBe("GT3 simulation");
  expect(groupText({ name: "Fotografía", interests: { slug: "grupo-own" } })).toBe("Fotografía");
  expect(groupText({ name: "My custom group" })).toBe("My custom group");
});
