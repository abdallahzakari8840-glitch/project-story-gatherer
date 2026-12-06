import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { PortalPage } from "@/components/portal/PortalPage";
import civilizations from "@/data/portal-index.json";
import { portalHead, SITE_URL } from "@/lib/portal-seo";

const TITLE = "حضارات | رحلة تفاعلية عبر الزمن";
const DESCRIPTION =
  "استكشف أعظم حضارات العالم بفصول مصوّرة وقراءة صوتية واختبارات وألعاب تفاعلية، واسأل تحوت مرشد الحكمة عن التاريخ والحضارات.";

export const Route = createFileRoute("/")({
  head: () => ({ ...portalHead(TITLE, DESCRIPTION, "/"), scripts: [{ type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: "حضارات", url: SITE_URL, inLanguage: ["ar", "en"], description: DESCRIPTION }) }] }),
  component: Index,
});

// The portal is a self-contained interactive page served from /portal.html; the
// React overlays (guide, accounts, group room) sit on top of it.
function Index() {
  return (
    <PortalPage>
      <h1>حضارات</h1><p>{DESCRIPTION}</p>
      <nav aria-label="الحضارات">{civilizations.map(civ => <div key={civ.id}><h2><Link to="/civilizations/$civId" params={{ civId: civ.id }}>{civ.name}</Link></h2><p>{civ.short}</p></div>)}</nav>
      <Link to="/privacy">سياسة الخصوصية</Link>
    </PortalPage>
  );
}
