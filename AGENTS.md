<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The civilizations portal is a self-contained vanilla HTML/JS app in `public/portal.html`, shown full-screen by `src/routes/index.tsx` in an iframe. Why: it is ~4k lines of imperative DOM code; porting to React would risk breaking its many features.
- Portal photos are hosted on the Lovable CDN and referenced through the `window.IMG_MAP` object in `portal.html` (gallery filename / landmark name / map record id -> URL). Why: hotlinking Wikimedia is rate-limited and many original filenames did not exist.
- Map libraries (d3, topojson, world-atlas) are vendored in `public/portal-lib/`. Why: the map should not depend on a third-party CDN.
- Map markers live outside the zoomed terrain layer and follow projected screen positions. Why: landmark icons and labels must stay small at every zoom level.
- Additional map galleries load from a curated JSON manifest with CDN URLs, precise captions and per-photo attribution. Why: civilizations without chapters still need reliable, accurately identified photo sets.
- Arabic-to-English translation runs through `src/routes/api/translate.ts`, while `public/portal-v5/i18n.js` preserves original DOM text and caches translations in the visitor's browser. Why: the imperative portal can translate current and dynamically inserted content without maintaining a second copy of every chapter.
- Indexable civilization and chapter routes use generated portal content and the shared iframe wrapper; run scripts/sync-portal-content.mjs after editing chapter content. Why: search engines need real text and stable links without replacing the interactive portal.
- Apply privacy-aware response headers in src/server.ts; keep resource CSP report-only until verified on published hosting. Why: private responses must not be cached and preview integration must remain usable.
- Optional portal map, day, builder and chapter-game scripts load through the shared promise loader on use. Why: homepage visitors should not download unused feature code.
