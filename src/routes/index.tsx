import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";

const PortalOverlays = lazy(() => import("@/components/portal/PortalOverlays"));

const TITLE = "حضارات | رحلة تفاعلية عبر الزمن";
const DESCRIPTION =
  "استكشف أعظم حضارات العالم بفصول مصوّرة وقراءة صوتية واختبارات وألعاب تفاعلية، واسأل تحوت مرشد الحكمة عن التاريخ والحضارات.";

const ORIGIN = "https://project-story-gatherer.vercel.app";
const OG_IMAGE = "https://commons.wikimedia.org/wiki/Special:FilePath/All_Gizah_Pyramids.jpg?width=1200";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: ORIGIN + "/" },
      { property: "og:image", content: OG_IMAGE },
      { property: "og:locale", content: "ar_EG" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: OG_IMAGE },
    ],
    links: [{ rel: "canonical", href: ORIGIN + "/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebSite",
              "@id": ORIGIN + "/#website",
              url: ORIGIN + "/",
              name: "حضارات",
              inLanguage: "ar",
              description: DESCRIPTION,
            },
            {
              "@type": "Organization",
              "@id": ORIGIN + "/#org",
              name: "حضارات",
              url: ORIGIN + "/",
              logo: ORIGIN + "/hadarat-logo.png",
            },
          ],
        }),
      },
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
      <a
        href="#portal-frame"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        تخطَّ إلى محتوى الموقع
      </a>
      {/* The interactive experience lives in the portal iframe below (it has
          its own visible H1); these headings give the outer document a
          meaningful outline for screen readers and search engines. */}
      <h1 className="sr-only">حضارات: رحلة تفاعلية عبر أعظم حضارات العالم</h1>
      <p className="sr-only">
        استكشف الحضارة المصرية وحضارة بلاد الرافدين والحضارة الإسلامية واليونانية والرومانية
        والصينية والصناعية عبر فصول مصوّرة واختبارات وألعاب وقراءة صوتية، واسأل تحوت مرشد
        الحكمة عن التاريخ والحضارات.
      </p>
      <iframe
        id="portal-frame"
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
