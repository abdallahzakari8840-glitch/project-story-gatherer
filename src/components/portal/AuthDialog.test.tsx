import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { supabaseAuthMock } = vi.hoisted(() => ({
  supabaseAuthMock: {
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    resend: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    signInWithOAuth: vi.fn(),
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: supabaseAuthMock },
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
  supabaseAuthMock.signInWithOAuth.mockResolvedValue({ error: null });
});

describe("AuthDialog", () => {
  it("renders in Arabic by default", () => {
    render(<AuthDialog open onOpenChange={() => {}} />);
    expect(screen.getByRole("heading", { name: "تسجيل الدخول" })).toBeTruthy();
    expect(screen.getByText("المتابعة باستخدام Google")).toBeTruthy();
    expect(screen.getByText("البريد الإلكتروني")).toBeTruthy();
    expect(screen.getByText("كلمة المرور")).toBeTruthy();
  });

  it("renders in English when language=en", () => {
    render(<AuthDialog open onOpenChange={() => {}} language="en" />);
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeTruthy();
    expect(screen.getByText("Continue with Google")).toBeTruthy();
    expect(screen.getByText("Email")).toBeTruthy();
    expect(screen.getByText("Password")).toBeTruthy();
    expect(screen.getByText("Forgot password?")).toBeTruthy();
    expect(screen.getByText("or continue with email")).toBeTruthy();
  });

  it("sends Google sign-in straight to Supabase OAuth on every host", async () => {
    render(<AuthDialog open onOpenChange={() => {}} language="en" />);

    fireEvent.click(screen.getByText("Continue with Google"));

    expect(supabaseAuthMock.signInWithOAuth).toHaveBeenCalledTimes(1);
    expect(supabaseAuthMock.signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: {
        redirectTo: window.location.origin,
        queryParams: { prompt: "select_account" },
      },
    });
  });

  it("shows resend-confirmation action after an unconfirmed sign-in", async () => {
    supabaseAuthMock.signInWithPassword.mockResolvedValue({
      error: new Error("Email not confirmed"),
    });
    render(<AuthDialog open onOpenChange={() => {}} language="en" />);

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password1" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText(/not confirmed yet/i)).toBeTruthy();
    expect(screen.getByText("Resend the confirmation email")).toBeTruthy();
  });

  it("explains an undeliverable email instead of showing the raw error", async () => {
    supabaseAuthMock.signInWithPassword.mockResolvedValue({
      error: new Error("Email to this address could not be delivered recently, so this message was not sent. Check the address or use a different one."),
    });
    render(<AuthDialog open onOpenChange={() => {}} />);

    fireEvent.change(screen.getByLabelText("البريد الإلكتروني"), { target: { value: "away@mail.com" } });
    fireEvent.change(screen.getByLabelText("كلمة المرور"), { target: { value: "password1" } });
    fireEvent.click(screen.getByRole("button", { name: "دخول" }));

    expect(await screen.findByText(/تعذّر توصيل رسالة إلى هذا البريد/)).toBeTruthy();
    expect(screen.queryByText(/could not be delivered/i)).toBeNull();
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
});
