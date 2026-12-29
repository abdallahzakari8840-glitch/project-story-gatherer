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
    if (password !== confirm) return setMsg({ ok: false, text: "كلمتا المرور غير متطابقتين." });
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setMsg({ ok: false, text: /weak|should be/i.test(error.message) ? "كلمة المرور ضعيفة: استخدم 8 أحرف على الأقل." : "تعذّر التحديث: " + error.message });
    else setMsg({ ok: true, text: "تم تغيير كلمة المرور بنجاح ✓" });
  }

  return (
    <main dir="rtl" className="grid min-h-dvh place-items-center bg-background p-4">
      <div className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-card p-6 shadow-lg">
        <img
          src="/hadarat-logo.png"
          alt="حضارات"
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
        <h1 className="text-center font-display text-xl">تعيين كلمة مرور جديدة</h1>
        {!ready ? (
          <p className="text-center text-sm text-muted-foreground">
            افتح هذه الصفحة من رابط الاستعادة الذي وصلك على البريد. إن انتهت صلاحية الرابط فاطلب رابطاً جديداً من نافذة تسجيل الدخول.
          </p>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="np">كلمة المرور الجديدة</Label>
              <Input id="np" type="password" dir="ltr" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="np2">تأكيد كلمة المرور</Label>
              <Input id="np2" type="password" dir="ltr" minLength={8} required value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
            </div>
            {msg && <p className={`rounded-md p-2.5 text-sm ${msg.ok ? "bg-secondary" : "bg-destructive/10 text-destructive"}`}>{msg.text}</p>}
            <Button type="submit" className="w-full" disabled={busy}>حفظ كلمة المرور</Button>
          </form>
        )}
        <Link to="/" className="block text-center text-sm text-primary hover:underline">العودة إلى حضارات</Link>
      </div>
    </main>
  );
}
