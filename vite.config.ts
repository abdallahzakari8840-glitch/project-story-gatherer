// Standard TanStack Start + React + Tailwind build setup (no platform preset).
// The nitro plugin produces the server output (.output); TanStack Start drives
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
    nitro(),
  ],
  // Resolve "@/*" path aliases from tsconfig.json natively (Vite 8).
  resolve: { tsconfigPaths: true },
  server: {
    // Accept the sandbox preview host (*.e2b.app); without this Vite
    // rejects the preview request with a 403 and the app never loads.
    allowedHosts: true,
  },
});
