import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { streamResponseMock, GatewayErrorMock } = vi.hoisted(() => {
  class GatewayErrorMock extends Error {
    code = "configuration_error";
    ids = { requestId: "test" };
  }
  return { streamResponseMock: vi.fn(), GatewayErrorMock };
});

vi.mock("@lovable.dev/ai-gateway", () => ({
  streamResponse: streamResponseMock,
  GatewayError: GatewayErrorMock,
}));

import { handleTranslate } from "./translate.server";

function translateRequest(body: unknown) {
  return new Request("http://localhost/api/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function gatewayStream(translations: string[]) {
  return (async function* () {
    yield {
      type: "response.output_text.delta",
      delta: JSON.stringify({ translations }),
    };
  })();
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

const ORIGINAL_KEY = process.env["LOVABLE_API_KEY"];

beforeEach(() => {
  streamResponseMock.mockReset();
  delete process.env["LOVABLE_API_KEY"];
});

afterEach(() => {
  vi.unstubAllGlobals();
  if (ORIGINAL_KEY === undefined) delete process.env["LOVABLE_API_KEY"];
  else process.env["LOVABLE_API_KEY"] = ORIGINAL_KEY;
});

describe("handleTranslate", () => {
  it("uses MyMemory when no gateway key is configured", async () => {
    const fetchMock = stubMyMemory((q) => `EN:${q}`);

    const res = await handleTranslate(translateRequest({ texts: ["مرحبا", "حضارات"] }));

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ translations: ["EN:مرحبا", "EN:حضارات"] });
    expect(streamResponseMock).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("uses the gateway when a key is configured", async () => {
    process.env["LOVABLE_API_KEY"] = "test-key";
    streamResponseMock.mockResolvedValue(gatewayStream(["Hello", "Civilizations"]));
    const fetchMock = stubMyMemory((q) => `EN:${q}`);

    const res = await handleTranslate(translateRequest({ texts: ["مرحبا", "حضارات"] }));

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ translations: ["Hello", "Civilizations"] });
    expect(streamResponseMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("falls back to MyMemory when the gateway fails", async () => {
    process.env["LOVABLE_API_KEY"] = "test-key";
    streamResponseMock.mockRejectedValue(new Error("gateway down"));
    stubMyMemory((q) => `EN:${q}`);

    const res = await handleTranslate(translateRequest({ texts: ["مرحبا"] }));

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ translations: ["EN:مرحبا"] });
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

  it("rejects invalid bodies with 400", async () => {
    const res = await handleTranslate(translateRequest({ texts: [] }));
    expect(res.status).toBe(400);
  });
});
