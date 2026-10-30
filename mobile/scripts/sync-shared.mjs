// Copy only platform-independent contracts. The mobile project remains runnable on its own.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../", import.meta.url));
const target = fileURLToPath(new URL("../src/shared/", import.meta.url));
mkdirSync(target, { recursive: true });
const files = {
  "database.ts": "src/integrations/supabase/types.ts",
  "profile.ts": "src/lib/profile.ts",
  "catalog.json": "src/i18n/catalog.json",
};
for (const [name, source] of Object.entries(files)) {
  const content = readFileSync(root + source, "utf8");
  if (process.argv.includes("--check")) {
    if (readFileSync(target + name, "utf8") !== content)
      throw new Error("Shared contract out of date: " + name);
  } else writeFileSync(target + name, content);
}
console.log(
  process.argv.includes("--check")
    ? "Shared contracts match the web source."
    : "Shared contracts synchronized.",
);
