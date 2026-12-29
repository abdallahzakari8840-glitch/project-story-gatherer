import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import logo from "@/assets/hadarat-logo.png.asset.json";
import { lovableAssetUrl } from "@/lib/utils";
import { GoogleButton } from "./GoogleButton";
import type { Profile } from "./useAuth";
import type { User } from "@supabase/supabase-js";

type Mode = "signin" | "signup" | "forgot";

const errText = (m: string) => {
  if (/Invalid login credentials/i.test(m)) return "البريد أو كلمة المرور غير صحيحة.";
  if (/Email not confirmed/i.test(m)) return "لم يتم تأكيد بريدك بعد. افتح رسالة التأكيد في بريدك أولاً.";
  if (/already registered|already exists/i.test(m)) return "هذا البريد مسجّل بالفعل. سجّل الدخول أو استعد كلمة المرور.";
  if (/Password should be|weak/i.test(m)) return "كلمة المرور ضعيفة: استخدم 8 أحرف على الأقل مع أرقام وحروف.";
  if (/rate limit/i.test(m)) return "محاولات كثيرة. انتظر قليلاً ثم حاول مرة أخرى.";
  return "حدث خطأ: " + m;
};

export function AuthDialog({ open, onOpenChange, initialMode = "signin" }: { open: boolean; onOpenChange: (v: boolean) => void; initialMode?: Mode }) {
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
    }
  }, [open, initialMode]);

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
          setMsg({ ok: true, text: "أرسلنا رسالة تأكيد إلى بريدك. افتحها واضغط الرابط لتفعيل حسابك ثم سجّل الدخول. إن لم تصل، راجع البريد غير المرغوب أو أعد إرسالها من الزر بالأسفل." });
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setMsg({ ok: true, text: "إن كان البريد مسجلاً فستصلك رسالة فيها رابط لتعيين كلمة مرور جديدة. راجع البريد غير المرغوب أيضاً." });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (/not confirmed/i.test(message)) setPendingConfirm(true);
      setMsg({ ok: false, text: errText(message) });
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    setMsg(null);
    const onLovableHost = /(^|\.)lovable\.app$|(^|\.)lovableproject\.com$/.test(window.location.hostname);
    try {
      if (!onLovableHost) {
        // Outside Lovable hosts the OAuth broker redirects away and never
        // completes the return trip, so go straight to Supabase's provider.
        const { error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: window.location.origin },
        });
        if (error) throw error;
        return; // browser is redirecting to Google
      }
      const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
      if (result.redirected) return;
      if (!result.error) {
        onOpenChange(false);
        return;
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin },
      });
      if (error) throw error;
    } catch (err) {
      const m = err instanceof Error ? err.message : "";
      setMsg({
        ok: false,
        text: /provider|unsupported/i.test(m)
          ? "تسجيل جوجل غير مفعّل بعد في إعدادات Supabase. فعّله من Authentication ← Providers ← Google ثم أعد المحاولة، أو سجّل بالبريد الإلكتروني."
          : "تعذّر تسجيل الدخول بجوجل. جرّب الدخول بالبريد الإلكتروني، أو أعد المحاولة بعد قليل.",
      });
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
        ? { ok: false, text: "تعذّرت إعادة الإرسال: " + errText(error.message) }
        : { ok: true, text: "أعدنا إرسال رسالة التأكيد إلى بريدك. راجع البريد الوارد والبريد غير المرغوب (Spam) أيضاً." },
    );
  }

  const title = mode === "signin" ? "تسجيل الدخول" : mode === "signup" ? "إنشاء حساب جديد" : "استعادة كلمة المرور";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-w-sm text-right">
        <DialogHeader className="items-center text-center">
          <img
            src="/hadarat-logo.png"
            alt="حضارات"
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
            {mode === "forgot" ? "اكتب بريدك وسنرسل لك رابطاً لتعيين كلمة مرور جديدة." : "احفظ اسمك والعب مع أصدقائك في الغرف الجماعية."}
          </DialogDescription>
        </DialogHeader>

        {mode !== "forgot" && (
          <>
            <GoogleButton onClick={google} disabled={busy} />
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" /> أو بالبريد الإلكتروني <span className="h-px flex-1 bg-border" />
            </div>
          </>
        )}

        <form onSubmit={submit} className="space-y-3">
          {mode === "signup" && (
            <div className="space-y-1.5">
              <Label htmlFor="auth-name">اسمك في اللعبة</Label>
              <Input id="auth-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="مثلاً: نفرتاري" />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="auth-email">البريد الإلكتروني</Label>
            <Input id="auth-email" type="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </div>
          {mode !== "forgot" && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="auth-pass">كلمة المرور</Label>
                {mode === "signin" && (
                  <button type="button" className="text-xs text-primary underline-offset-2 hover:underline" onClick={() => { setMode("forgot"); setMsg(null); }}>
                    نسيت كلمة المرور؟
                  </button>
                )}
              </div>
              <Input id="auth-pass" type="password" dir="ltr" required minLength={mode === "signup" ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} />
            </div>
          )}
          {msg && <p className={`rounded-md p-2.5 text-sm ${msg.ok ? "bg-secondary text-secondary-foreground" : "bg-destructive/10 text-destructive"}`}>{msg.text}</p>}
          {pendingConfirm && mode !== "forgot" && (
            <Button type="button" variant="outline" className="w-full" onClick={resendConfirmation} disabled={busy || !email}>
              إعادة إرسال رسالة التأكيد إلى بريدي
            </Button>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "لحظة…" : mode === "signin" ? "دخول" : mode === "signup" ? "إنشاء الحساب" : "أرسل رابط الاستعادة"}
          </Button>
        </form>

        <div className="text-center text-sm text-muted-foreground">
          {mode === "signin" ? (
            <>ليس لديك حساب؟ <button className="text-primary hover:underline" onClick={() => { setMode("signup"); setMsg(null); }}>أنشئ حساباً</button></>
          ) : (
            <button className="text-primary hover:underline" onClick={() => { setMode("signin"); setMsg(null); }}>العودة لتسجيل الدخول</button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AccountDialog({ open, onOpenChange, user, profile, onSaved }: { open: boolean; onOpenChange: (v: boolean) => void; user: User; profile: Profile | null; onSaved: (p: Profile) => void }) {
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
    if (error) setMsg("تعذّر الحفظ، حاول مرة أخرى.");
    else {
      onSaved(next);
      setMsg("تم الحفظ ✓");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-w-sm text-right">
        <DialogHeader>
          <DialogTitle className="font-display">حسابي</DialogTitle>
          <DialogDescription dir="ltr" className="text-right">{user.email}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="acc-name">اسم العرض</Label>
            <Input id="acc-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="acc-bio">نبذة قصيرة</Label>
            <Input id="acc-bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={300} />
          </div>
          {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
          <div className="flex gap-2">
            <Button className="flex-1" onClick={save} disabled={busy}>حفظ</Button>
            <Button variant="outline" onClick={async () => { await supabase.auth.signOut(); onOpenChange(false); }}>تسجيل الخروج</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
