import { createFileRoute } from "@tanstack/react-router";

const TITLE = "بوابة الحضارات التفاعلية | رحلة عبر الزمن";
const DESCRIPTION =
  "استكشف أعظم حضارات العالم بفصول مصوّرة واختبارات تفاعلية وأطلس وخريطة ومتحف: المصرية والعراقية والإسلامية واليونانية والرومانية والصينية والثورة الصناعية.";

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

// The portal is a self-contained interactive page served from /portal.html.
function Index() {
  return (
    <main className="h-dvh w-full overflow-hidden bg-background">
      <iframe
        src="/portal.html"
        title="بوابة الحضارات التفاعلية"
        className="block h-full w-full border-0"
        allow="autoplay; fullscreen"
      />
    </main>
  );
}
