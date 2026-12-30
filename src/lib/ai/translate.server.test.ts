import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { handleTranslate } from "./translate.server";

function translateRequest(body: unknown) {
  return new Request("http://localhost/api/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function stubMyMemory(translate: (q: string) => string) {
  const fetchMock = vi.fn(async (input: unknown) => {
    const url = new URL(String(input));
    const q = url.searchParams.get("q") ?? "";
    return new Response(
      JSON.stringify({ responseStatus: 200, responseData: { translatedText: translate(q) } }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const ORIGINAL_EMAIL = process.env["MYMEMORY_EMAIL"];

beforeEach(() => {
  delete process.env["MYMEMORY_EMAIL"];
});

afterEach(() => {
  vi.unstubAllGlobals();
  if (ORIGINAL_EMAIL === undefined) delete process.env["MYMEMORY_EMAIL"];
  else process.env["MYMEMORY_EMAIL"] = ORIGINAL_EMAIL;
});

describe("handleTranslate", () => {
  it("translates a batch through MyMemory preserving order", async () => {
    const fetchMock = stubMyMemory((q) => `EN:${q}`);

    const res = await handleTranslate(translateRequest({ texts: ["مرحبا", "حضارات"] }));

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ translations: ["EN:مرحبا", "EN:حضارات"] });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("splits long texts for MyMemory and rejoins them", async () => {
    const fetchMock = stubMyMemory((q) => `EN(${q.length})`);
    const long = "حضارات ".repeat(120).trim();

    const res = await handleTranslate(translateRequest({ texts: [long] }));

    expect(res.status).toBe(200);
    const data = (await res.json()) as { translations: string[] };
    expect(fetchMock.mock.calls.length).toBeGreaterThan(1);
    expect(data.translations[0]).toContain("EN(");
    expect(data.translations[0]!.length).toBeLessThan(long.length);
  });

  it("accepts chapter paragraphs longer than the old 1600-char limit", async () => {
    const fetchMock = stubMyMemory((q) => `EN:${q}`);
    const longParagraph = "حضارات عظيمة بنت مدناً ومعابد. ".repeat(90).trim(); // ~2700 chars
    expect(longParagraph.length).toBeGreaterThan(1600);

    const res = await handleTranslate(translateRequest({ texts: [longParagraph] }));

    expect(res.status).toBe(200);
    const data = (await res.json()) as { translations: (string | null)[] };
    expect(data.translations).toHaveLength(1);
    expect(data.translations[0]).toContain("EN:");
    expect(fetchMock.mock.calls.length).toBeGreaterThan(1); // split into MyMemory-sized chunks
  });

  it("returns 502 when MyMemory reports quota exhaustion", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            responseStatus: 403,
            responseData: { translatedText: "YOU USED ALL YOUR AVAILABLE FREE TRANSLATIONS" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    const res = await handleTranslate(translateRequest({ texts: ["مرحبا"] }));

    expect(res.status).toBe(502);
  });

  it("isolates failures per string: one quota hit does not discard the batch", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: unknown) => {
        const url = new URL(String(input));
        const q = url.searchParams.get("q") ?? "";
        if (q.includes("حضارات")) {
          return new Response(
            JSON.stringify({
              responseStatus: 403,
              responseData: { translatedText: "YOU USED ALL YOUR AVAILABLE FREE TRANSLATIONS" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({ responseStatus: 200, responseData: { translatedText: `EN:${q}` } }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    const res = await handleTranslate(translateRequest({ texts: ["مرحبا", "حضارات"] }));

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ translations: ["EN:مرحبا", null] });
  });

  it("sends MYMEMORY_EMAIL as the contact parameter when configured", async () => {
    process.env["MYMEMORY_EMAIL"] = "owner@example.com";
    const fetchMock = stubMyMemory((q) => `EN:${q}`);

    const res = await handleTranslate(translateRequest({ texts: ["مرحبا"] }));

    expect(res.status).toBe(200);
    expect(String(fetchMock.mock.calls[0]![0])).toContain("de=owner%40example.com");
  });

  it("rejects invalid bodies with 400", async () => {
    const res = await handleTranslate(translateRequest({ texts: [] }));
    expect(res.status).toBe(400);
  });

  it("falls back to Google Translate when MyMemory reports quota", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: unknown) => {
        const url = String(input);
        if (url.includes("mymemory")) {
          return new Response(
            JSON.stringify({
              responseStatus: 403,
              responseData: { translatedText: "YOU USED ALL YOUR AVAILABLE FREE TRANSLATIONS" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        const q = new URL(url).searchParams.get("q") ?? "";
        return new Response(JSON.stringify([[[`GT:${q}`]]]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }),
    );

    const res = await handleTranslate(translateRequest({ texts: ["مرحبا"] }));

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ translations: ["GT:مرحبا"] });
  });

  it("returns 502 when both MyMemory and Google fail", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network down");
      }),
    );

    const res = await handleTranslate(translateRequest({ texts: ["مرحبا"] }));

    expect(res.status).toBe(502);
  });
});
