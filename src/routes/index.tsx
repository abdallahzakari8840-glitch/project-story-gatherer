import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";

const PortalOverlays = lazy(() => import("@/components/portal/PortalOverlays"));

const TITLE = "حضارات | رحلة تفاعلية عبر الزمن";
const DESCRIPTION =
  "استكشف أعظم حضارات العالم بفصول مصوّرة وقراءة صوتية واختبارات وألعاب تفاعلية، واسأل تحوت مرشد الحكمة عن أي سؤال في التاريخ والجغرافيا.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

// The portal is a self-contained interactive page served from /portal.html; the
// React overlays (guide, accounts, group room) sit on top of it.
function Index() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return (
    <main className="h-dvh w-full overflow-hidden bg-background">
      <iframe
        src="/portal.html"
        title="حضارات"
        className="block h-full w-full border-0"
        allow="autoplay; fullscreen; microphone; clipboard-write"
      />
      {hydrated && (
        <Suspense fallback={null}>
          <PortalOverlays />
        </Suspense>
      )}
    </main>
  );
}
