import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import logo from "@/assets/hadarat-logo.png.asset.json";
import { lovableAssetUrl } from "@/lib/utils";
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
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setMsg(null);
      setPendingConfirm(false);
      const oauthError = readOAuthReturnError(en);
      if (oauthError) setMsg({ ok: false, text: oauthError });
    }
  }, [open, initialMode, en]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    setPendingConfirm(false);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        onOpenChange(false);
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, data: { display_name: name.trim() || undefined } },
        });
        if (error) throw error;
        if (data.session) onOpenChange(false);
        else {
          setPendingConfirm(true);
          setMsg({ ok: true, text: t("أرسلنا رسالة تأكيد إلى بريدك. افتحها واضغط الرابط لتفعيل حسابك ثم سجّل الدخول. إن لم تصل، راجع البريد غير المرغوب أو أعد إرسالها من الزر بالأسفل.", "We sent a confirmation email. Open it and click the link to activate your account, then sign in. If it did not arrive, check Spam or resend it with the button below.") });
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setMsg({ ok: true, text: t("إن كان البريد مسجلاً فستصلك رسالة فيها رابط لتعيين كلمة مرور جديدة. راجع البريد غير المرغوب أيضاً.", "If this email is registered, you will receive a message with a link to set a new password. Check Spam too.") });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (/not confirmed/i.test(message)) setPendingConfirm(true);
      setMsg({ ok: false, text: errText(message, en) });
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    setMsg(null);
    try {
      // Always go straight to Supabase's Google provider. The Lovable OAuth
      // broker redirects away and does not reliably complete the return
      // trip, and Google sign-in needs Supabase's own client configured
      // anyway — one code path on every host (Vercel, Lovable, preview).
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

  async function resendConfirmation() {
    setBusy(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: window.location.origin },
    });
    setBusy(false);
    setMsg(
      error
        ? { ok: false, text: t("تعذّرت إعادة الإرسال: ", "Could not resend: ") + errText(error.message, en) }
        : { ok: true, text: t("أعدنا إرسال رسالة التأكيد إلى بريدك. راجع البريد الوارد والبريد غير المرغوب (Spam) أيضاً.", "We resent the confirmation email. Check your inbox and Spam folder too.") },
    );
  }

  const title = mode === "signin" ? t("تسجيل الدخول", "Sign in") : mode === "signup" ? t("إنشاء حساب جديد", "Create a new account") : t("استعادة كلمة المرور", "Reset your password");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir={en ? "ltr" : "rtl"} className={`max-w-sm ${en ? "text-left" : "text-right"}`}>
        <DialogHeader className="items-center text-center">
          <img
            src="/hadarat-logo.png"
            alt={t("حضارات", "Hadarat")}
            className="mb-1 h-10 w-auto"
            onError={(e) => {
              const img = e.currentTarget;
              if (!img.dataset["fallback"]) {
                img.dataset["fallback"] = "1";
                img.src = lovableAssetUrl(logo.url);
              } else if (img.dataset["fallback"] === "1") {
                img.dataset["fallback"] = "2";
                img.src = "/apple-touch-icon.png";
              }
            }}
          />
          <DialogTitle className="font-display">{title}</DialogTitle>
          <DialogDescription>
            {mode === "forgot" ? t("اكتب بريدك وسنرسل لك رابطاً لتعيين كلمة مرور جديدة.", "Enter your email and we will send you a link to set a new password.") : t("احفظ اسمك والعب مع أصدقائك في الغرف الجماعية.", "Save your name and play with friends in group rooms.")}
          </DialogDescription>
        </DialogHeader>

        {mode !== "forgot" && (
          <>
            <GoogleButton onClick={google} disabled={busy} label={t("المتابعة باستخدام Google", "Continue with Google")} />
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" /> {t("أو بالبريد الإلكتروني", "or continue with email")} <span className="h-px flex-1 bg-border" />
            </div>
          </>
        )}

        <form onSubmit={submit} className="space-y-3">
          {mode === "signup" && (
            <div className="space-y-1.5">
              <Label htmlFor="auth-name">{t("اسمك في اللعبة", "Your in-game name")}</Label>
              <Input id="auth-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={t("مثلاً: نفرتاري", "e.g. Nefertari")} />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="auth-email">{t("البريد الإلكتروني", "Email")}</Label>
            <Input id="auth-email" type="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </div>
          {mode !== "forgot" && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="auth-pass">{t("كلمة المرور", "Password")}</Label>
                {mode === "signin" && (
                  <button type="button" className="text-xs text-primary underline-offset-2 hover:underline" onClick={() => { setMode("forgot"); setMsg(null); }}>
                    {t("نسيت كلمة المرور؟", "Forgot password?")}
                  </button>
                )}
              </div>
              <Input id="auth-pass" type="password" dir="ltr" required minLength={mode === "signup" ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} />
            </div>
          )}
          {msg && <p className={`rounded-md p-2.5 text-sm ${msg.ok ? "bg-secondary text-secondary-foreground" : "bg-destructive/10 text-destructive"}`}>{msg.text}</p>}
          {pendingConfirm && mode !== "forgot" && (
            <Button type="button" variant="outline" className="w-full" onClick={resendConfirmation} disabled={busy || !email}>
              {t("إعادة إرسال رسالة التأكيد إلى بريدي", "Resend the confirmation email")}
            </Button>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? t("لحظة…", "Please wait…") : mode === "signin" ? t("دخول", "Sign in") : mode === "signup" ? t("إنشاء الحساب", "Create account") : t("أرسل رابط الاستعادة", "Send reset link")}
          </Button>
        </form>

        <div className="text-center text-sm text-muted-foreground">
          {mode === "signin" ? (
            <>{t("ليس لديك حساب؟", "No account yet?")} <button className="text-primary hover:underline" onClick={() => { setMode("signup"); setMsg(null); }}>{t("أنشئ حساباً", "Create one")}</button></>
          ) : (
            <button className="text-primary hover:underline" onClick={() => { setMode("signin"); setMsg(null); }}>{t("العودة لتسجيل الدخول", "Back to sign in")}</button>
          )}
        </div>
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
