import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import mark from "@/assets/hadarat-logo.png.asset.json";
import { lovableAssetUrl } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "تعيين كلمة مرور جديدة | حضارات" },
      { name: "description", content: "اختر كلمة مرور جديدة لحسابك في حضارات." },
      { property: "og:title", content: "تعيين كلمة مرور جديدة | حضارات" },
      { property: "og:description", content: "اختر كلمة مرور جديدة لحسابك في حضارات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [en] = useState(() => {
    try {
      return localStorage.getItem("hadaratLang") === "en";
    } catch {
      return false;
    }
  });
  const t = (ar: string, enText: string) => (en ? enText : ar);

  useEffect(() => {
    const isRecovery = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setReady(true);
    });
    void supabase.auth.getSession().then(({ data: d }) => {
      if (d.session && (isRecovery || d.session)) setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return setMsg({ ok: false, text: t("كلمتا المرور غير متطابقتين.", "Passwords do not match.") });
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error)
      setMsg({
        ok: false,
        text: /weak|should be/i.test(error.message)
          ? t("كلمة المرور ضعيفة: استخدم 8 أحرف على الأقل.", "Weak password: use at least 8 characters.")
          : t("تعذّر التحديث: ", "Could not update: ") + error.message,
      });
    else setMsg({ ok: true, text: t("تم تغيير كلمة المرور بنجاح ✓", "Password changed successfully ✓") });
  }

  return (
    <main dir={en ? "ltr" : "rtl"} className={`grid min-h-dvh place-items-center bg-background p-4 ${en ? "text-left" : "text-right"}`}>
      <div className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-card p-6 shadow-lg">
        <img
          src="/hadarat-logo.png"
          alt={t("حضارات", "Hadarat")}
          className="mx-auto h-10 w-auto"
          onError={(e) => {
            const img = e.currentTarget;
            if (!img.dataset["fallback"]) {
              img.dataset["fallback"] = "1";
              img.src = lovableAssetUrl(mark.url);
            } else if (img.dataset["fallback"] === "1") {
              img.dataset["fallback"] = "2";
              img.src = "/apple-touch-icon.png";
            }
          }}
        />
        <h1 className="text-center font-display text-xl">{t("تعيين كلمة مرور جديدة", "Set a new password")}</h1>
        {!ready ? (
          <p className="text-center text-sm text-muted-foreground">
            {t(
              "افتح هذه الصفحة من رابط الاستعادة الذي وصلك على البريد. إن انتهت صلاحية الرابط فاطلب رابطاً جديداً من نافذة تسجيل الدخول.",
              "Open this page from the recovery link sent to your email. If the link expired, request a new one from the sign-in window.",
            )}
          </p>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="np">{t("كلمة المرور الجديدة", "New password")}</Label>
              <Input id="np" type="password" dir="ltr" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="np2">{t("تأكيد كلمة المرور", "Confirm password")}</Label>
              <Input id="np2" type="password" dir="ltr" minLength={8} required value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
            </div>
            {msg && <p className={`rounded-md p-2.5 text-sm ${msg.ok ? "bg-secondary" : "bg-destructive/10 text-destructive"}`}>{msg.text}</p>}
            <Button type="submit" disabled={busy}>{t("حفظ كلمة المرور", "Save password")}</Button>
          </form>
        )}
        <Link to="/" className="block text-center text-sm text-primary hover:underline">{t("العودة إلى حضارات", "Back to Hadarat")}</Link>
      </div>
    </main>
  );
}
