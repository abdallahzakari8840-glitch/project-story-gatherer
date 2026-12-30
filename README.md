# Project Story Gatherer — حضارات

دول ملفين لنفس المشروع ادمج بينهم و حلل افكرهم و اخرج باحسن نتيجه ممكنه و صلح مشكلة الصور لانها مش ظاهرة

An educational Arabic history/civilizations site for school students: a vanilla
HTML/JS portal (`public/portal.html`) embedded full-screen in a TanStack Start
+ React app, with Supabase auth (email OTP code + Google), multiplayer
classroom games over Supabase Realtime presence, and Arabic→English translation
via MyMemory.

## Development

You need Bun (recommended) or Node.js.

```sh
git clone <this-repository-url>
cd <repository-name>
bun install
bun run dev
```

## Environment

Set these in `.env` (see `.env.example` if present) or your host's env settings:

- `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (and their server-side
  `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` counterparts)
- Optional: `AI_API_KEY` (+ `AI_GATEWAY_URL`, `AI_MODEL`) to enable the Thoth
  chat assistant on an OpenAI-compatible endpoint; without it, Thoth answers
  from Wikipedia.
- Optional: `MYMEMORY_EMAIL` to raise the MyMemory translation quota.

## Images

Portal photos load from Wikimedia Commons (`Special:FilePath` URLs in
`window.IMG_MAP` / `window.IMG_FILES` in `public/portal.html`). To self-host
them, download the files listed in `download-images.md` into `public/images/`
and point the `IMG_MAP` values at the local paths.
