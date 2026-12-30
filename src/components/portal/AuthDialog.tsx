import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { GoogleButton } from "./GoogleButton";
import { OAUTH_ERROR_KEY, type Profile } from "./useAuth";
import type { User } from "@supabase/supabase-js";

type Mode = "signin" | "signup" | "forgot";

const errText = (m: string, en = false) => {
  if (/Invalid login credentials/i.test(m)) return en ? "Incorrect email or password." : "البريد أو كلمة المرور غير صحيحة.";
  if (/Email not confirmed/i.test(m))
    return en ? "Your email is not confirmed yet. Open the confirmation message in your inbox first." : "لم يتم تأكيد بريدك بعد. افتح رسالة التأكيد في بريدك أولاً.";
  if (/already registered|already exists/i.test(m))
    return en ? "This email is already registered. Sign in or reset your password." : "هذا البريد مسجّل بالفعل. سجّل الدخول أو استعد كلمة المرور.";
  if (/Password should be|weak/i.test(m))
    return en ? "Weak password: use at least 8 characters with letters and numbers." : "كلمة المرور ضعيفة: استخدم 8 أحرف على الأقل مع أرقام وحروف.";
  if (/rate limit/i.test(m)) return en ? "Too many attempts. Wait a moment and try again." : "محاولات كثيرة. انتظر قليلاً ثم حاول مرة أخرى.";
  if (/token.*(expired|invalid)|invalid.*(otp|code)/i.test(m))
    return en ? "This code is invalid or has expired. Check the code and try again." : "هذا الرمز غير صحيح أو انتهت صلاحيته. تأكد من الرمز وحاول مجدداً.";
  if (/could not be delivered|undeliverable|delivery failed|bounc/i.test(m))
    return en
      ? "An email could not be delivered to this address (it may be invalid or full). Try a different email, or continue with Google."
      : "تعذّر توصيل رسالة إلى هذا البريد الإلكتروني (قد يكون غير صحيح أو ممتلئاً). جرّب بريداً آخر أو تابع بجوجل.";
  if (/invalid format|unable to validate/i.test(m))
    return en ? "This email address looks invalid. Check its spelling and try again." : "يبدو أن هذا البريد الإلكتروني غير صحيح. راجع كتابته وحاول مجدداً.";
  return (en ? "Something went wrong: " : "حدث خطأ: ") + m;
};

const googleErrorText = (m: string, en = false) => {
  if (/provider|unsupported|not enabled/i.test(m))
    return en
      ? "Google sign-in is not fully configured in Supabase. Under Authentication → Providers → Google, enable it and make sure BOTH Client ID and Client Secret are filled in (\"missing OAuth secret\" means the Secret field is empty), then Save and try again — or use your email."
      : "تسجيل جوجل غير مكتمل الإعداد في Supabase. من Authentication ← Providers ← Google فعّل الخيار وتأكد أن Client ID وClient Secret مكتوبان معاً (رسالة missing OAuth secret تعني أن حقل Secret فارغ)، ثم اضغط Save وحاول مجدداً — أو سجّل بالبريد الإلكتروني.";
  if (/redirect|404|not found/i.test(m))
    return en
      ? "Google rejected the return URL (redirect_uri). In Google Cloud Console the authorized redirect URI must be exactly https://kuwtngxkmyxiynyugmoq.supabase.co/auth/v1/callback, and in Supabase add this site's domain under Redirect URLs, then try again."
      : "رفض جوجل رابط العودة (redirect_uri). في Google Cloud Console يجب أن يكون Authorized redirect URI هو https://kuwtngxkmyxiynyugmoq.supabase.co/auth/v1/callback بالضبط، وفي Supabase أضف نطاق هذا الموقع ضمن Redirect URLs ثم حاول مجدداً.";
  return en ? "Could not sign in with Google. Try your email instead, or try again in a moment." : "تعذّر تسجيل الدخول بجوجل. جرّب الدخول بالبريد الإلكتروني، أو أعد المحاولة بعد قليل.";
};

/**
 * Best-effort check of Supabase's public settings: does it report the Google
 * provider as configured? Lets the dialog explain a missing provider here
 * instead of redirecting into Supabase's raw JSON error page
 * (e.g. "Unsupported provider: missing OAuth secret"). `null` = unknown,
 * in which case sign-in proceeds as before.
 */
async function googleProviderConfigured(): Promise<boolean | null> {
  try {
    const client = supabase as unknown as { supabaseUrl?: string; supabaseKey?: string };
    const base = client.supabaseUrl?.replace(/\/+$/, "");
    const key = client.supabaseKey;
    if (!base || !key) return null;
    const res = await fetch(`${base}/auth/v1/settings`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { external?: { google?: boolean } };
    return typeof data.external?.google === "boolean" ? data.external.google : null;
  } catch {
    return null;
  }
}

/** Explains an error captured when returning from the OAuth provider (see useAuth). */
const readOAuthReturnError = (en: boolean): string | null => {
  try {
    const raw = localStorage.getItem(OAUTH_ERROR_KEY);
    if (!raw) return null;
    localStorage.removeItem(OAUTH_ERROR_KEY);
    const { error = "", description = "", at = 0 } = JSON.parse(raw) as { error?: string; description?: string; at?: number };
    if (Date.now() - at > 10 * 60 * 1000) return null;
    const combined = `${error} ${description}`;
    if (/access_denied/i.test(combined))
      return en
        ? "Google sign-in was cancelled. Please try again and choose your account to finish signing in."
        : "تم إلغاء تسجيل الدخول بجوجل. حاول مرة أخرى واختر حسابك لإكمال الدخول.";
    if (/provider|unsupported|not enabled|redirect|404|not found/i.test(combined)) return googleErrorText(combined, en);
    const detail = description || error;
    return (en ? "Could not sign in with Google" : "تعذّر تسجيل الدخول بجوجل") + (detail ? `: ${detail}` : ".");
  } catch {
    return null;
  }
};

export function AuthDialog({ open, onOpenChange, initialMode = "signin", language = "ar" }: { open: boolean; onOpenChange: (v: boolean) => void; initialMode?: Mode; language?: "ar" | "en" }) {
  const en = language === "en";
  const t = (ar: string, enText: string) => (en ? enText : ar);
  // Email login is one-time-code based: step 1 collects the address (and an
  // optional in-game name used when the account is first created), step 2
  // verifies the code Supabase emailed. The legacy initialMode values
  // ("signin" | "signup" | "forgot") sent by the portal bridge all map to
  // this same flow.
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (open) {
      setStep("email");
      setCode("");
      setMsg(null);
      setResendIn(0);
      const oauthError = readOAuthReturnError(en);
      if (oauthError) setMsg({ ok: false, text: oauthError });
    }
  }, [open, initialMode, en]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const id = setTimeout(() => setResendIn((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(id);
  }, [resendIn]);

  async function sendCode() {
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        shouldCreateUser: true,
        ...(name.trim() ? { data: { display_name: name.trim() } } : {}),
      },
    });
    if (error) throw error;
  }

  async function submitEmail(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await sendCode();
      setCode("");
      setStep("code");
      setResendIn(30);
    } catch (err) {
      setMsg({ ok: false, text: errText(err instanceof Error ? err.message : String(err), en) });
    } finally {
      setBusy(false);
    }
  }

  async function resendCode() {
    setBusy(true);
    setMsg(null);
    try {
      await sendCode();
      setResendIn(30);
      setMsg({ ok: true, text: t("أعدنا إرسال الرمز إلى بريدك. راجع البريد الوارد وغير المرغوب أيضاً.", "We resent the code to your email. Check your inbox and Spam folder too.") });
    } catch (err) {
      setMsg({ ok: false, text: errText(err instanceof Error ? err.message : String(err), en) });
    } finally {
      setBusy(false);
    }
  }

  // Accept Western, Arabic-Indic (٠١٢) and Persian digits alike: Egyptian
  // keyboards often produce the latter two while typing a code from email.
  const normalizeCodeDigits = (v: string) =>
    v
      .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
      .replace(/\D/g, "");

  async function verifyWith(tokenRaw: string) {
    const token = tokenRaw.trim();
    if (token.length < 4) {
      setMsg({ ok: false, text: t("أدخل الرمز المُرسل إلى بريدك أولاً.", "Enter the code sent to your email first.") });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token, type: "email" });
      if (error) throw error;
      onOpenChange(false);
    } catch (err) {
      setMsg({ ok: false, text: errText(err instanceof Error ? err.message : String(err), en) });
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(e: React.FormEvent) {
    e.preventDefault();
    await verifyWith(code);
  }

  function backToEmail() {
    setStep("email");
    setCode("");
    setMsg(null);
  }

  async function google() {
    setBusy(true);
    setMsg(null);
    try {
      // Always go straight to Supabase's Google provider (PKCE flow) so the
      // return trip completes reliably on every host.
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin,
          queryParams: { prompt: "select_account" },
          skipBrowserRedirect: true,
        },
      });
      if (error) throw error;
      // If Supabase reports Google as not configured, explain it here
      // instead of landing on its raw JSON error page.
      if ((await googleProviderConfigured()) === false) {
        setMsg({ ok: false, text: googleErrorText("provider is not enabled", en) });
        return;
      }
      if (data?.url) window.location.href = data.url;
    } catch (err) {
      const m = err instanceof Error ? err.message : "";
      setMsg({ ok: false, text: googleErrorText(m, en) });
    } finally {
      setBusy(false);
    }
  }

  const title = step === "email" ? t("تسجيل الدخول", "Sign in") : t("أدخل رمز التحقق", "Enter verification code");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir={en ? "ltr" : "rtl"} className={`max-w-sm ${en ? "text-left" : "text-right"}`}>
        <DialogHeader className="items-center text-center">
          <img
            width={720}
            height={181}
            src="/hadarat-logo.webp"
            alt={t("حضارات", "Hadarat")}
            className="mb-1 h-10 w-auto"
            onError={(e) => {
              const img = e.currentTarget;
              if (!img.dataset["fallback"]) {
                img.dataset["fallback"] = "1";
                img.src = "/apple-touch-icon.png";
              }
            }}
          />
          <DialogTitle className="font-display">{title}</DialogTitle>
          <DialogDescription>
            {step === "email"
              ? t("سجّل بالبريد: نرسل لك رمزاً من ٦ أرقام تدخله هنا فيتم الدخول — بدون كلمة مرور وبدون روابط.", "Sign in with email: we send you a 6-digit code — enter it here to sign in. No password, no links.")
              : t(`أرسلنا رمز التحقق إلى ${email || "بريدك"}. أدخل الرمز لإكمال تسجيل الدخول.`, `We sent a verification code to ${email}. Enter it to finish signing in.`)}
          </DialogDescription>
        </DialogHeader>

        {step === "email" ? (
          <form onSubmit={submitEmail} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="auth-name">{t("اسمك في اللعبة (اختياري)", "Your in-game name (optional)")}</Label>
              <Input id="auth-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={t("مثلاً: نفرتاري", "e.g. Nefertari")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="auth-email">{t("البريد الإلكتروني", "Email")}</Label>
              <Input id="auth-email" type="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </div>
            {msg && <p className={`rounded-md p-2.5 text-sm ${msg.ok ? "bg-secondary text-secondary-foreground" : "bg-destructive/10 text-destructive"}`}>{msg.text}</p>}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? t("لحظة…", "Please wait…") : t("أرسل الرمز إلى بريدي", "Send code to my email")}
            </Button>
            <p className="text-center text-xs text-muted-foreground">{t("ليس لديك حساب؟ لا مشكلة — أول رمز صحيح ينشئ لك حساباً تلقائياً.", "No account yet? No problem — your first correct code creates one automatically.")}</p>
          </form>
        ) : (
          <form onSubmit={submitCode} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="auth-code">{t("رمز التحقق", "Verification code")}</Label>
              <Input
                id="auth-code"
                type="text"
                dir="ltr"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                required
                maxLength={10}
                value={code}
                onChange={(e) => {
                  const next = normalizeCodeDigits(e.target.value);
                  setCode(next);
                  if (next.length === 6) void verifyWith(next);
                }}
                className="text-center font-mono text-lg tracking-[0.4em]"
                placeholder="••••••"
              />
            </div>
            {msg && <p className={`rounded-md p-2.5 text-sm ${msg.ok ? "bg-secondary text-secondary-foreground" : "bg-destructive/10 text-destructive"}`}>{msg.text}</p>}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? t("لحظة…", "Please wait…") : t("تأكيد الرمز والدخول", "Verify code and sign in")}
            </Button>
            <div className="flex items-center justify-between text-sm">
              <button type="button" className="text-primary underline-offset-2 hover:underline" onClick={backToEmail} disabled={busy}>
                {t("استخدم بريداً آخر", "Use a different email")}
              </button>
              <button type="button" className="text-primary underline-offset-2 hover:underline disabled:no-underline disabled:opacity-50" onClick={resendCode} disabled={busy || resendIn > 0}>
                {resendIn > 0 ? t(`إعادة الإرسال بعد ${resendIn} ث`, `Resend in ${resendIn}s`) : t("إعادة إرسال الرمز", "Resend code")}
              </button>
            </div>
            <p className="text-center text-xs text-muted-foreground">{t("لم يصلك الرمز؟ راجع البريد غير المرغوب (Spam) أيضاً.", "Didn't get the code? Check your Spam folder too.")}</p>
          </form>
        )}

        {step === "email" && (
          <>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" /> {t("أو تابع باستخدام", "or continue with")} <span className="h-px flex-1 bg-border" />
            </div>
            <GoogleButton onClick={google} disabled={busy} label={t("المتابعة باستخدام Google", "Continue with Google")} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function AccountDialog({ open, onOpenChange, user, profile, onSaved, language = "ar" }: { open: boolean; onOpenChange: (v: boolean) => void; user: User; profile: Profile | null; onSaved: (p: Profile) => void; language?: "ar" | "en" }) {
  const en = language === "en";
  const t = (ar: string, enText: string) => (en ? enText : ar);
  const [name, setName] = useState(profile?.display_name ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setName(profile?.display_name ?? "");
      setBio(profile?.bio ?? "");
      setMsg(null);
    }
  }, [open, profile]);

  async function save() {
    setBusy(true);
    const next = { display_name: name.trim().slice(0, 40) || null, bio: bio.trim().slice(0, 300) || null, avatar_url: profile?.avatar_url ?? null };
    const { error } = await supabase.from("profiles").upsert({ id: user.id, ...next });
    setBusy(false);
    if (error) setMsg(t("تعذّر الحفظ، حاول مرة أخرى.", "Could not save, please try again."));
    else {
      onSaved(next);
      setMsg(t("تم الحفظ ✓", "Saved ✓"));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir={en ? "ltr" : "rtl"} className={`max-w-sm ${en ? "text-left" : "text-right"}`}>
        <DialogHeader>
          <DialogTitle className="font-display">{t("حسابي", "My account")}</DialogTitle>
          <DialogDescription dir="ltr" className="text-right">{user.email}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="acc-name">{t("اسم العرض", "Display name")}</Label>
            <Input id="acc-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="acc-bio">{t("نبذة قصيرة", "Short bio")}</Label>
            <Input id="acc-bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={300} />
          </div>
          {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
          <div className="flex gap-2">
            <Button className="flex-1" onClick={save} disabled={busy}>{t("حفظ", "Save")}</Button>
            <Button variant="outline" onClick={async () => { await supabase.auth.signOut(); onOpenChange(false); }}>{t("تسجيل الخروج", "Sign out")}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
