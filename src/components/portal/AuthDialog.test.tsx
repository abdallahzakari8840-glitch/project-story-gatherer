import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { supabaseAuthMock } = vi.hoisted(() => ({
  supabaseAuthMock: {
    signInWithOtp: vi.fn(),
    verifyOtp: vi.fn(),
    signInWithOAuth: vi.fn(),
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: supabaseAuthMock,
    supabaseUrl: "https://test.supabase.co",
    supabaseKey: "test-publishable-key",
  },
}));

import { AuthDialog } from "./AuthDialog";

// Radix Dialog pieces jsdom lacks.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as typeof ResizeObserver;
Element.prototype.hasPointerCapture = () => false;
Element.prototype.setPointerCapture = () => {};
Element.prototype.releasePointerCapture = () => {};
Element.prototype.scrollIntoView = () => {};
window.matchMedia = (q: string) =>
  ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList;

beforeEach(() => {
  vi.clearAllMocks();
  supabaseAuthMock.signInWithOtp.mockResolvedValue({ error: null });
  supabaseAuthMock.verifyOtp.mockResolvedValue({ error: null });
  supabaseAuthMock.signInWithOAuth.mockResolvedValue({ error: null });
  // The Google preflight checks Supabase's public settings; default to
  // "unknown" (offline) so tests exercise the proceed-anyway path.
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AuthDialog (email code login)", () => {
  it("renders the email step in Arabic by default, without any password field", () => {
    render(<AuthDialog open onOpenChange={() => {}} />);
    expect(screen.getByRole("heading", { name: "تسجيل الدخول" })).toBeTruthy();
    expect(screen.getByText("المتابعة باستخدام Google")).toBeTruthy();
    expect(screen.getByText("البريد الإلكتروني")).toBeTruthy();
    expect(screen.getByRole("button", { name: "أرسل الرمز إلى بريدي" })).toBeTruthy();
    expect(screen.queryByLabelText("كلمة المرور")).toBeNull();
  });

  it("renders the email step in English when language=en", () => {
    render(<AuthDialog open onOpenChange={() => {}} language="en" />);
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeTruthy();
    expect(screen.getByText("Continue with Google")).toBeTruthy();
    expect(screen.getByText("Email")).toBeTruthy();
    expect(screen.getByText("or continue with")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Send code to my email" })).toBeTruthy();
    expect(screen.queryByLabelText("Password")).toBeNull();
  });

  it("sends a Google sign-in straight to Supabase OAuth on every host", async () => {
    render(<AuthDialog open onOpenChange={() => {}} language="en" />);

    fireEvent.click(screen.getByText("Continue with Google"));

    expect(supabaseAuthMock.signInWithOAuth).toHaveBeenCalledTimes(1);
    expect(supabaseAuthMock.signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: {
        redirectTo: window.location.origin,
        queryParams: { prompt: "select_account" },
        skipBrowserRedirect: true,
      },
    });
  });

  it("explains an undeliverable email instead of showing the raw error", async () => {
    supabaseAuthMock.signInWithOtp.mockResolvedValue({
      error: new Error("Email to this address could not be delivered recently, so this message was not sent. Check the address or use a different one."),
    });
    render(<AuthDialog open onOpenChange={() => {}} />);

    fireEvent.change(screen.getByLabelText("البريد الإلكتروني"), { target: { value: "away@mail.com" } });
    fireEvent.click(screen.getByRole("button", { name: "أرسل الرمز إلى بريدي" }));

    expect(await screen.findByText(/تعذّر توصيل رسالة إلى هذا البريد/)).toBeTruthy();
    expect(screen.queryByText(/could not be delivered/i)).toBeNull();
  });

  it("completes the code flow: send code, enter it, verify, close", async () => {
    const onOpenChange = vi.fn();
    render(<AuthDialog open onOpenChange={onOpenChange} language="en" />);

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code to my email" }));

    expect(await screen.findByRole("heading", { name: "Enter verification code" })).toBeTruthy();
    expect(supabaseAuthMock.signInWithOtp).toHaveBeenCalledWith({
      email: "a@b.com",
      options: { shouldCreateUser: true },
    });

    // Six digits auto-submit (the button shows "Please wait…" while verifying).
    fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: "123456" } });

    await vi.waitFor(() => {
      expect(supabaseAuthMock.verifyOtp).toHaveBeenCalledWith({ email: "a@b.com", token: "123456", type: "email" });
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("shows a friendly message for a wrong or expired code", async () => {
    supabaseAuthMock.verifyOtp.mockResolvedValue({
      error: new Error("Token has expired or is invalid"),
    });
    render(<AuthDialog open onOpenChange={() => {}} />);

    fireEvent.change(screen.getByLabelText("البريد الإلكتروني"), { target: { value: "a@b.com" } });
    fireEvent.click(screen.getByRole("button", { name: "أرسل الرمز إلى بريدي" }));
    expect(await screen.findByRole("heading", { name: "أدخل رمز التحقق" })).toBeTruthy();

    // Six digits auto-submit.
    fireEvent.change(screen.getByLabelText("رمز التحقق"), { target: { value: "000000" } });

    expect(await screen.findByText(/غير صحيح أو انتهت صلاحيته/)).toBeTruthy();
  });

  it("shows redirect guidance when Google rejects the return URL", async () => {
    supabaseAuthMock.signInWithOAuth.mockResolvedValue({
      error: new Error("Error 404: redirect_uri_mismatch"),
    });
    render(<AuthDialog open onOpenChange={() => {}} language="en" />);

    fireEvent.click(screen.getByText("Continue with Google"));

    expect(await screen.findByText(/Google Cloud Console/)).toBeTruthy();
    expect(screen.getByText(/auth\/v1\/callback/)).toBeTruthy();
  });

  it("explains a captured OAuth return error when the dialog opens", async () => {
    localStorage.setItem(
      "hadaratAuthError",
      JSON.stringify({ error: "access_denied", description: "The user cancelled the flow", at: Date.now() }),
    );
    render(<AuthDialog open onOpenChange={() => {}} />);

    expect(await screen.findByText(/تم إلغاء تسجيل الدخول بجوجل/)).toBeTruthy();
    expect(localStorage.getItem("hadaratAuthError")).toBeNull();
  });

  it("accepts Arabic-Indic digits and auto-submits at six digits", async () => {
    const onOpenChange = vi.fn();
    render(<AuthDialog open onOpenChange={onOpenChange} language="en" />);

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code to my email" }));
    expect(await screen.findByRole("heading", { name: "Enter verification code" })).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: "١٢٣٤٥٦" } });

    await vi.waitFor(() => {
      expect(supabaseAuthMock.verifyOtp).toHaveBeenCalledWith({ email: "a@b.com", token: "123456", type: "email" });
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("puts the email-code form before the Google alternative", () => {
    render(<AuthDialog open onOpenChange={() => {}} language="en" />);
    const sendBtn = screen.getByRole("button", { name: "Send code to my email" });
    const googleBtn = screen.getByText("Continue with Google");
    expect(sendBtn.compareDocumentPosition(googleBtn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
