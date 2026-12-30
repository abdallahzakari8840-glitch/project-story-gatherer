// Standard TanStack Start + React + Tailwind build setup.
// The nitro plugin produces the server output; TanStack Start drives
// SSR from src/server.ts via its `server.entry` option below.
import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";

// Production (Vercel) security + caching headers, emitted into
// .vercel/output/config.json by the Nitro vercel preset.
// CSP notes: portal.html and the hydrated shell rely on inline scripts and
// styles, and the lazy-loaded code-highlighting chunk (shiki, WASM) needs
// script evaluation; origins are still restricted to 'self' plus exactly the
// services the app already uses (Supabase REST/Realtime, Google Fonts,
// MyMemory + Google Translate browser fallbacks, Wikipedia API fallback).
// Wikimedia/Google avatar images come through img-src https:.
// COOP/CORP are deliberately omitted so the Supabase OAuth redirect/popup
// flows keep working unchanged.
const CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
  "font-src 'self' data: https://fonts.gstatic.com; " +
  "img-src 'self' data: blob: https:; media-src 'self' blob: data: https:; " +
  "connect-src 'self' http://localhost:* ws://localhost:* https://*.supabase.co " +
  "wss://*.supabase.co https://api.mymemory.translated.net " +
  "https://translate.googleapis.com https://*.wikipedia.org https://va.vercel-scripts.com; " +
  "frame-src 'self'; frame-ancestors 'self'; worker-src 'self' blob:; " +
  "object-src 'none'; base-uri 'self'; form-action 'self'";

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
    nitro({
      preset: "vercel",
      routeRules: {
        "/**": {
          headers: {
            "content-security-policy": CSP,
            "x-content-type-options": "nosniff",
            "x-frame-options": "SAMEORIGIN",
            "referrer-policy": "strict-origin-when-cross-origin",
            "permissions-policy": "camera=(), geolocation=(), payment=(), microphone=(self)",
            "strict-transport-security": "max-age=31536000; includeSubDomains",
          },
        },
        // The portal document itself always revalidates so new ?v= script
        // tags are picked up immediately after a deploy.
        "/portal.html": {
          headers: { "cache-control": "public, max-age=0, must-revalidate" },
        },
        // Portal scripts carry ?v= cache-busters; data files and the
        // day/video images change rarely — short shared-cache lifetime
        // with background revalidation keeps them fresh within the hour.
        "/portal-v5/**": {
          headers: { "cache-control": "public, max-age=3600, stale-while-revalidate=86400" },
        },
        "/portal-lib/**": {
          headers: { "cache-control": "public, max-age=3600, stale-while-revalidate=86400" },
        },
        // Brand artwork is displayed at only 22–48px and ships as optimized
        // WebP (720px logo / 160px mark); week-long cache with background
        // revalidation. The PNG originals stay for crawlers/JSON-LD.
        "/hadarat-logo.webp": {
          headers: { "cache-control": "public, max-age=604800, stale-while-revalidate=2592000" },
        },
        "/hadarat-mark.webp": {
          headers: { "cache-control": "public, max-age=604800, stale-while-revalidate=2592000" },
        },
        "/hadarat-logo.png": {
          headers: { "cache-control": "public, max-age=604800, stale-while-revalidate=2592000" },
        },
        "/hadarat-mark.png": {
          headers: { "cache-control": "public, max-age=604800, stale-while-revalidate=2592000" },
        },
        "/favicon.png": {
          headers: { "cache-control": "public, max-age=604800, stale-while-revalidate=2592000" },
        },
        "/apple-touch-icon.png": {
          headers: { "cache-control": "public, max-age=604800, stale-while-revalidate=2592000" },
        },
      },
    }),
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
