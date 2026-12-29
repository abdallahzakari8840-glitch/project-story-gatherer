import { afterEach, describe, expect, it, vi } from "vitest";

import {
  answerFromWikipediaInBrowser,
  lastUserTextFromBody,
  uiStreamResponse,
} from "./wiki-fallback";

const EXTRACT =
  "الأهرامات في الجيزة بناها المصريون القدماء قبل آلاف السنين لتكون مقابر ملكية محصنة للفراعنة، وقد برعوا في نحت الحجر ونقله بدقة مذهلة رغم بساطة أدواتهم في ذلك العصر البعيد.";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("answerFromWikipediaInBrowser", () => {
  it("searches then reads the top article and composes a sourced answer", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ query: { search: [{ title: "أهرامات الجيزة" }] } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ query: { pages: [{ title: "أهرامات الجيزة", extract: EXTRACT }] } }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const answer = await answerFromWikipediaInBrowser("لماذا بنى المصريون الأهرامات؟", "ar");

    expect(answer).toContain("الأهرامات في الجيزة");
    expect(answer).toContain("المصادر:");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const searchUrl = String(fetchMock.mock.calls[0]?.[0]);
    expect(searchUrl).toContain("ar.wikipedia.org");
    expect(searchUrl).toContain("origin=*");
  });

  it("returns null when Wikipedia cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    await expect(answerFromWikipediaInBrowser("ما أطول نهر؟", "ar")).resolves.toBeNull();
  });
});

describe("lastUserTextFromBody", () => {
  it("reads the last user message from a serialized transport body", () => {
    const body = JSON.stringify({
      messages: [
        { role: "user", parts: [{ type: "text", text: "سؤال أول" }] },
        { role: "assistant", parts: [{ type: "text", text: "جواب" }] },
        { role: "user", parts: [{ type: "text", text: "سؤال أخير؟" }] },
      ],
    });
    expect(lastUserTextFromBody(body)).toBe("سؤال أخير؟");
    expect(lastUserTextFromBody("not json")).toBeNull();
  });
});

describe("uiStreamResponse", () => {
  it("emits an SSE stream useChat can parse", async () => {
    const res = uiStreamResponse("إجابة **قصيرة**");
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/event-stream");
    const body = await res.text();
    expect(body).toContain('"type":"text-start"');
    expect(body).toContain('"type":"text-delta"');
    expect(body).toContain("إجابة **قصيرة**");
    expect(body).toContain("data: [DONE]");
  });
});
