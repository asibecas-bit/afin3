import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";

export default defineConfig(({ command }) => ({
  server: { allowedHosts: ["terminal.local"] },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    dedupe: ["react", "react-dom", "@tanstack/react-router", "@tanstack/react-query"],
  },
  plugins: [
    tailwindcss(),
    tanstackStart({ server: { entry: "server" } }),
    ...(command === "build"
      ? [
          // Vercel sets VERCEL=1 during builds; its preset writes .vercel/output
          // (Build Output API). Elsewhere (Lovable) keep the Cloudflare worker build.
          process.env["VERCEL"]
            ? nitro({ preset: "vercel" })
            : nitro({
                preset: "cloudflare-module",
                output: { dir: "dist", serverDir: "dist/server", publicDir: "dist/client" },
                cloudflare: { nodeCompat: true, deployConfig: true },
              }),
        ]
      : []),
    react(),
  ],
}));
