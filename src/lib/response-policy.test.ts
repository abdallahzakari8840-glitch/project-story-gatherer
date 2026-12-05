import { describe, expect, it } from "vitest";
import { applyResponsePolicy } from "./response-policy";

describe("Private response caching", () => {
  it("never caches AI API responses", () => {
    const response = applyResponsePolicy(new Request("https://example.test/api/chat"), new Response("answer"));
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });
  it("never caches password recovery pages", () => {
    const response = applyResponsePolicy(new Request("https://example.test/reset-password"), new Response("recovery", { headers: { "content-type": "text/html" } }));
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });
  it("never caches a response containing account cookies", () => {
    const response = applyResponsePolicy(new Request("https://example.test/"), new Response("account", { headers: { "set-cookie": "session=test; Secure; HttpOnly" } }));
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });
  it("allows the portal iframe and Lovable editor but not arbitrary embedding", () => {
    const response = applyResponsePolicy(new Request("https://example.test/"), new Response("page", { headers: { "content-type": "text/html" } }));
    expect(response.headers.get("Content-Security-Policy")).toBe("frame-ancestors 'self' https://lovable.dev https://*.lovable.dev https://*.lovable.app");
  });
});