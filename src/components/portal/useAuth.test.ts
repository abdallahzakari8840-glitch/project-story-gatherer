import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: {} } }));

import { captureOAuthReturnError, OAUTH_ERROR_KEY } from "./useAuth";

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("captureOAuthReturnError", () => {
  it("stores error params from the query string and cleans them, keeping code", () => {
    window.history.replaceState(null, "", "/?error=access_denied&error_description=denied&code=abc123");

    captureOAuthReturnError();

    const stored = JSON.parse(localStorage.getItem(OAUTH_ERROR_KEY) ?? "{}") as { error?: string; description?: string; at?: number };
    expect(stored.error).toBe("access_denied");
    expect(stored.description).toBe("denied");
    expect(typeof stored.at).toBe("number");
    expect(window.location.search).toContain("code=abc123");
    expect(window.location.search).not.toContain("error=");
  });

  it("also reads errors returned in the hash fragment", () => {
    window.history.replaceState(null, "", "/#error=server_error&error_description=boom");

    captureOAuthReturnError();

    const stored = JSON.parse(localStorage.getItem(OAUTH_ERROR_KEY) ?? "{}") as { error?: string };
    expect(stored.error).toBe("server_error");
    expect(window.location.hash).not.toContain("error=");
  });

  it("does nothing on a normal visit", () => {
    captureOAuthReturnError();
    expect(localStorage.getItem(OAUTH_ERROR_KEY)).toBeNull();
  });
});
