import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { PortalPage } from "@/components/portal/PortalPage";
import index from "@/data/portal-index.json";
import content from "@/data/portal-content.json";
import { portalHead, SITE_URL } from "@/lib/portal-seo";

export const Route = createFileRoute("/chapters/$civId/$chapter")({
  beforeLoad: ({ params }) => {
    const civ = index.find(c => c.id === params.civId);
    if (!/^[1-8]$/.test(params.chapter) || !civ?.chapters[Number(params.chapter) - 1]) throw notFound();
  },
  head: ({ params }) => {
    const ch = index.find(c => c.id === params.civId)?.chapters[Number(params.chapter) - 1];
    const path = `/chapters/${params.civId}/${params.chapter}`;
    const head = portalHead(`${ch?.title ?? "الفصول"} | حضارات`, ch?.description ?? "فصول مصوّرة عن حضارات العالم.", path, true);
    return { ...head, scripts: ch ? [{ type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@type": "Article", headline: ch.title, description: ch.description, inLanguage: "ar", mainEntityOfPage: SITE_URL + path, publisher: { "@type": "Organization", name: "حضارات", url: SITE_URL } }).replace(/</g, "\\u003c") }] : [] };
  },
  component: Chapter,
});

function Chapter() {
  const { civId, chapter } = Route.useParams();
  const civ = content.find(c => c.id === civId), ch = civ?.chapters[Number(chapter) - 1];
  if (!civ || !ch) return null;
  return <PortalPage civ={civId} chapter={chapter}>
    <nav aria-label="مسار الصفحة"><Link to="/">حضارات</Link> / <Link to="/civilizations/$civId" params={{ civId }}>{civ.name}</Link> / {ch.title}</nav>
    <article><h1>{ch.title}</h1><div dangerouslySetInnerHTML={{ __html: ch.content }} /></article>
    <nav aria-label="فصول الحضارة">{civ.chapters.map((x, i) => <Link className="block py-2" key={x.title} to="/chapters/$civId/$chapter" params={{ civId, chapter: String(i + 1) }}>{x.title}</Link>)}</nav>
  </PortalPage>;
}