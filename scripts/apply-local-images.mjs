// One-time localization step for portal imagery.
//
// Drop the downloaded image files (flat, keeping their original basenames)
// into public/images/, then run:  node scripts/apply-local-images.mjs
//
// The script rewrites every Lovable asset URL
//   [https://project-story-gatherer.lovable.app]/__l5e/assets-v1/<uuid>/<file>.webp
// to the local path /images/<file>.webp in the portal markup and data files,
// but only for files that actually exist in public/images/. Anything else
// keeps its current URL (and the runtime Wikimedia fallback still covers it).
// Safe to re-run: already-local URLs are left untouched.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const imagesDir = join(root, "public", "images");

if (!existsSync(imagesDir)) {
  console.error(`Missing folder: ${imagesDir}`);
  console.error("Create public/images/ and put the downloaded .webp files there first.");
  process.exit(1);
}

const localFiles = new Set(
  readdirSync(imagesDir, { withFileTypes: true })
    .filter((d) => d.isFile() && !d.name.startsWith("."))
    .map((d) => d.name),
);
if (!localFiles.size) {
  console.error(`No image files found in ${imagesDir} — nothing to do.`);
  process.exit(1);
}

const targets = [
  join(root, "public", "portal.html"),
  join(root, "public", "portal-lib", "map-galleries.json"),
];

const assetRe = /(?:https:\/\/project-story-gatherer\.lovable\.app)?\/__l5e\/assets-v1\/[^/"'\s)]+\/([A-Za-z0-9._-]+)/g;
const referenced = new Set();
let totalReplacements = 0;

for (const file of targets) {
  const before = readFileSync(file, "utf8");
  let replacements = 0;
  const after = before.replace(assetRe, (match, basename) => {
    referenced.add(basename);
    if (localFiles.has(basename)) {
      replacements++;
      return `/images/${basename}`;
    }
    return match;
  });
  for (const m of before.matchAll(assetRe)) referenced.add(m[1]);
  if (after !== before) writeFileSync(file, after);
  totalReplacements += replacements;
  console.log(`${file.replace(root + "/", "")}: ${replacements} local URLs`);
}

const missing = [...referenced].filter((b) => !localFiles.has(b)).sort();
console.log(`\nLocalized: ${totalReplacements} URLs from ${localFiles.size} files in public/images/`);
if (missing.length) {
  console.log(`\nStill remote (${missing.length}) — files not found in public/images/:`);
  for (const b of missing) console.log("  " + b);
} else {
  console.log("\nAll referenced images are now local. No remote image URLs remain in portal data.");
}
