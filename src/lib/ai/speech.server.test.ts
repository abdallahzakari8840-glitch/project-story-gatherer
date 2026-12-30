import { describe, expect, it } from "vitest";

import { handleSpeech, handleSpeechAvailability } from "./speech.server";

function ttsRequest(body: unknown) {
  return new Request("http://localhost/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("handleSpeechAvailability", () => {
  it("reports server TTS unavailable so the client uses browser voices", async () => {
    const res = handleSpeechAvailability();
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ available: false });
  });
});

describe("handleSpeech", () => {
  it("returns 503 tts_unavailable for any request", async () => {
    const res = await handleSpeech(ttsRequest({ text: "مرحبا", voice: "Kore" }));
    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toMatchObject({ code: "tts_unavailable" });
  });

  it("returns 503 even for an empty body", async () => {
    const res = await handleSpeech(ttsRequest({}));
    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toMatchObject({ code: "tts_unavailable" });
  });
});
