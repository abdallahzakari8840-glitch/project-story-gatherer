// SSR/API responses only; CDN assets already have immutable caching at their edge.
export function applyResponsePolicy(request: Request, response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  const path = new URL(request.url).pathname;
  if (path.startsWith("/api/") || path === "/reset-password" || request.headers.has("authorization") || headers.has("set-cookie")) headers.set("Cache-Control", "private, no-store");
  else if (headers.get("content-type")?.includes("text/html")) headers.set("Cache-Control", "no-cache");
  if (headers.get("content-type")?.includes("text/html")) {
    // The app itself, its same-origin iframe, and Lovable's editor may embed it.
    headers.set("Content-Security-Policy", "frame-ancestors 'self' https://lovable.dev https://*.lovable.dev https://*.lovable.app");
    // Report-only while preview-injected scripts and hosting headers are verified after publish.
    headers.set("Content-Security-Policy-Report-Only", "default-src 'self'; script-src 'self' 'unsafe-inline' https://*.lovable.dev https://*.lovable.app https://cdn.gpteng.co; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' https: data: blob:; connect-src 'self' https: wss: ws:; media-src 'self' blob: data: https:; frame-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'");
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}