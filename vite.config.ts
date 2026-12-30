// Standard TanStack Start + React + Tailwind build setup.
// The nitro plugin produces the server output; TanStack Start drives
// SSR from src/server.ts via its `server.entry` option below.
import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";

export default defineConfig({
  plugins: [
    tailwindcss(),
    tanstackStart({
      // Build the server from src/server.ts (our SSR error wrapper) instead
      // of the default generated entry.
      server: { entry: "server" },
    }),
    viteReact(),
    // Explicit Vercel preset so `bun run build` emits .vercel/output
    // (serverless functions + static assets) that Vercel can serve.
    // Without it the build falls back to a plain node-server bundle
    // (.output/server/index.mjs) which Vercel does not run, leaving
    // the deployed site blank. Dev/preview (vite dev) is unaffected.
    nitro({ preset: "vercel" }),
  ],
  // Resolve "@/*" path aliases from tsconfig.json natively (Vite 8).
  resolve: { tsconfigPaths: true },
  build: {
    // The Thoth chat (streamdown/shiki) and 3D model (three.js) chunks are
    // ~900 kB but lazy-loaded via React.lazy, so they never block first
    // paint. Raise the warning limit to match that architecture instead of
    // splitting vendor code unnaturally.
    chunkSizeWarningLimit: 1000,
  },
  server: {
    // Accept the sandbox preview host (*.e2b.app); without this Vite
    // rejects the preview request with a 403 and the app never loads.
    allowedHosts: true,
  },
});
