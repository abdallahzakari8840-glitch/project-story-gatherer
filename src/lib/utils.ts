import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Lovable serves /__l5e/assets-v1/* only on its own hosts (*.lovable.app /
 * *.lovableproject.com). Outside Lovable (local dev, Arena preview, static
 * hosting) those paths 404, so point them at the published site instead.
 * Mirrors the runtime rewrite in public/portal.html (L5E-REWRITE block).
 */
const LOVABLE_PUBLISHED_HOST = "https://project-story-gatherer.lovable.app";

export function resolveLovableAssetUrl(url: string, hostname: string): string {
  if (!url.startsWith("/__l5e/")) return url;
  if (/(^|\.)lovable\.app$|(^|\.)lovableproject\.com$/.test(hostname)) return url;
  return LOVABLE_PUBLISHED_HOST + url;
}

export function lovableAssetUrl(url: string): string {
  const hostname = typeof window !== "undefined" ? window.location.hostname : "";
  return resolveLovableAssetUrl(url, hostname);
}
