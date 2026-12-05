import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";

const PortalOverlays = lazy(() => import("./PortalOverlays"));

export function PortalPage({ civ, chapter, children }: { civ?: string; chapter?: string; children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => setHydrated(true), []);
  const params = new URLSearchParams();
  if (civ) params.set("civ", civ);
  if (chapter) params.set("chapter", chapter);
  const query = params.toString();
  return (
    <main className="relative h-dvh w-full overflow-hidden bg-background" id="portal-content">
      <a className="portal-skip" href="#portal-frame" onClick={() => document.querySelector<HTMLIFrameElement>("#portal-frame")?.contentWindow?.focus()}>تخطي القائمة إلى المحتوى</a>
      {!loaded && <div className="portal-fallback">{children}</div>}
      <iframe id="portal-frame" src={`/portal.html${query ? `?${query}` : ""}`} title="حضارات — الفصول والألعاب التفاعلية" className="block h-full w-full border-0" onLoad={() => setLoaded(true)} allow="autoplay; fullscreen; microphone; clipboard-write" />
      {hydrated && <Suspense fallback={null}><PortalOverlays /></Suspense>}
    </main>
  );
}