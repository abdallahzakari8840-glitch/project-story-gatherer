import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { streamSpeechMock, GatewayErrorMock } = vi.hoisted(() => {
  class GatewayErrorMock extends Error {
    code = "configuration_error";
    ids = { requestId: "test" };
  }
  return { streamSpeechMock: vi.fn(), GatewayErrorMock };
});

vi.mock("@lovable.dev/ai-gateway", () => ({
  streamSpeech: streamSpeechMock,
  GatewayError: GatewayErrorMock,
}));

import { handleSpeech } from "./speech.server";

function ttsRequest(body: unknown) {
  return new Request("http://localhost/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function okStream() {
  return {
    toResponse: () =>
      new Response('data: {"type":"speech.audio.done"}\n\n', {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      }),
  };
}

beforeEach(() => {
  streamSpeechMock.mockReset();
  delete process.env["LOVABLE_API_KEY"];
  delete (globalThis as { LOVABLE_API_KEY?: unknown }).LOVABLE_API_KEY;
});

afterEach(() => {
  delete process.env["LOVABLE_API_KEY"];
  delete (globalThis as { LOVABLE_API_KEY?: unknown }).LOVABLE_API_KEY;
});

describe("handleSpeech", () => {
  it("returns 503 tts_unavailable without a gateway key and never calls the gateway", async () => {
    const res = await handleSpeech(ttsRequest({ text: "مرحبا", voice: "Kore" }));
    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toMatchObject({ code: "tts_unavailable" });
    expect(streamSpeechMock).not.toHaveBeenCalled();
  });

  it("forwards the selected voice to the gateway", async () => {
    process.env["LOVABLE_API_KEY"] = "test-key";
    streamSpeechMock.mockResolvedValue(okStream());

    const res = await handleSpeech(ttsRequest({ text: "نص للقراءة", voice: "Fenrir" }));

    expect(res.status).toBe(200);
    expect(streamSpeechMock).toHaveBeenCalledTimes(1);
    const [payload, options] = streamSpeechMock.mock.calls[0] as [
      {
        model: string;
        contents: { parts: { text: string }[] }[];
        generationConfig: {
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: string } } };
        };
      },
      { apiKey?: string },
    ];
    expect(payload.model).toBe("google/gemini-3.1-flash-tts-preview");
    expect(payload.contents[0]?.parts[0]?.text).toBe("نص للقراءة");
    expect(payload.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName).toBe(
      "Fenrir",
    );
    expect(options.apiKey).toBe("test-key");
  });

  it("falls back to Charon for an unknown voice id", async () => {
    process.env["LOVABLE_API_KEY"] = "test-key";
    streamSpeechMock.mockResolvedValue(okStream());

    await handleSpeech(ttsRequest({ text: "مرحبا", voice: "NotAVoice" }));

    const payload = streamSpeechMock.mock.calls[0]?.[0] as {
      generationConfig: {
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: string } } };
      };
    };
    expect(payload.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName).toBe(
      "Charon",
    );
  });

  it("rejects empty or over-long text with 400 before calling the gateway", async () => {
    process.env["LOVABLE_API_KEY"] = "test-key";
    expect((await handleSpeech(ttsRequest({ text: "   ", voice: "Kore" }))).status).toBe(400);
    expect((await handleSpeech(ttsRequest({ text: "x".repeat(1801), voice: "Kore" }))).status).toBe(
      400,
    );
    expect(streamSpeechMock).not.toHaveBeenCalled();
  });

  it("maps gateway failures to 502 tts_failed", async () => {
    process.env["LOVABLE_API_KEY"] = "test-key";
    streamSpeechMock.mockRejectedValue(new GatewayErrorMock("boom"));

    const res = await handleSpeech(ttsRequest({ text: "مرحبا", voice: "Leda" }));

    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toMatchObject({ code: "tts_failed" });
  });
});
