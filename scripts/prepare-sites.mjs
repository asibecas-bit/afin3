import { mkdirSync, writeFileSync, copyFileSync } from "node:fs";

// Nitro emits Cloudflare modules plus assets into the Sites artifact layout.
// The provider expects server/index.js as its ESM entrypoint.
mkdirSync("dist/server", { recursive: true });
mkdirSync("dist/.openai", { recursive: true });
writeFileSync("dist/server/index.js", 'export { default } from "./index.mjs";\n');
copyFileSync(".openai/hosting.json", "dist/.openai/hosting.json");
