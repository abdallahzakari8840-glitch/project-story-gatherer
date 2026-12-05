import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { PortalPage } from "@/components/portal/PortalPage";
import index from "@/data/portal-index.json";
import content from "@/data/portal-content.json";
import { portalHead, SITE_URL } from "@/lib/portal-seo";

export const Route = createFileRoute("/civilizations/$civId")({
  beforeLoad: ({ params }) => { if (!index.some(c => c.id === params.civId)) throw notFound(); },
  head: ({ params }) => {
    const civ = index.find(c => c.id === params.civId);
    return portalHead(`${civ?.name ?? "الحضارات"} | حضارات`, civ ? `${civ.short}. استكشف فصول ${civ.name} المصوّرة وألعابها واختباراتها وآثارها.` : "استكشف حضارات العالم.", `/civilizations/${params.civId}`);
  },
  component: Civilization,
});

function Civilization() {
  const { civId } = Route.useParams();
  const civ = content.find(c => c.id === civId);
  if (!civ) return null;
  return <PortalPage civ={civId}>
    <nav aria-label="مسار الصفحة"><Link to="/">حضارات</Link> / {civ.name}</nav>
    <h1>{civ.name}</h1><p>{civ.short}</p>
    <ol>{civ.chapters.map((ch, i) => <li key={ch.title}><Link to="/chapters/$civId/$chapter" params={{ civId, chapter: String(i + 1) }}>{ch.title}</Link></li>)}</ol>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "حضارات", item: SITE_URL }, { "@type": "ListItem", position: 2, name: civ.name, item: `${SITE_URL}/civilizations/${civId}` }] }).replace(/</g, "\\u003c") }} />
  </PortalPage>;
}