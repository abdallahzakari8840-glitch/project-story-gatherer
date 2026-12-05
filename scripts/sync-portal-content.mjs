// Extract only literal teaching data, never execute the imperative portal in Node.
import ts from 'typescript';
import vm from 'node:vm';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const html = readFileSync('public/portal.html', 'utf8');
const inline = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
const coreMatch = html.match(/src="(\/portal-lib\/portal-core[^"?]*\.js)/);
const source = coreMatch ? readFileSync(`public${coreMatch[1]}`, 'utf8') : inline;
const ast = ts.createSourceFile('portal.js', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
let civs = [], galleries = {}, images = {};
const literal = node => vm.runInNewContext(`(${node.getText(ast)})`, {}, { timeout: 1000 });
for (const statement of ast.statements) {
  if (ts.isVariableStatement(statement)) for (const declaration of statement.declarationList.declarations) {
    if (!declaration.initializer) continue;
    if (declaration.name.getText(ast) === 'civilizations') civs = literal(declaration.initializer);
    if (declaration.name.getText(ast) === 'civGalleries') galleries = literal(declaration.initializer);
  }
  if (!ts.isExpressionStatement(statement)) continue;
  const e = statement.expression;
  if (ts.isBinaryExpression(e) && e.left.getText(ast) === 'window.IMG_MAP') images = literal(e.right);
  if (ts.isCallExpression(e) && e.expression.getText(ast) === 'addChapters') {
    const [id, chapters] = e.arguments.map(literal);
    const civ = civs.find(c => c.id === id); if (civ) civ.chapters.push(...chapters);
  }
}
if (civs.length !== 7 || civs.some(c => c.chapters.length !== 8)) throw Error('Portal curriculum extraction changed; review before regenerating.');
const covers = { egypt: 'Sphinx of Giza 15.jpg', mesopotamia: 'Ishtar Gate Pergamon Museum.jpg' };
const plain = s => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const content = civs.map(c => ({ id: c.id, name: c.name, short: c.short, image: images.g?.[covers[c.id] || galleries[c.id]?.[0]?.[0]] || '', chapters: c.chapters.map(ch => ({ title: ch.title, content: ch.content })) }));
mkdirSync('src/data', { recursive: true });
writeFileSync('src/data/portal-content.json', JSON.stringify(content));
writeFileSync('src/data/portal-index.json', JSON.stringify(content.map(c => ({ ...c, chapters: c.chapters.map(ch => ({ title: ch.title, description: plain(ch.content).slice(0, 160) })) }))));
const base = 'https://project-story-gatherer.lovable.app';
const paths = ['/', '/privacy', ...content.flatMap(c => [`/civilizations/${c.id}`, ...c.chapters.map((_, i) => `/chapters/${c.id}/${i + 1}`)])];
writeFileSync('public/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + paths.map(p => `<url><loc>${base}${p}</loc></url>`).join('\n') + '\n</urlset>\n');
console.log(`Synced ${content.length} civilizations, ${content.reduce((n,c) => n + c.chapters.length,0)} chapters and ${paths.length} sitemap URLs.`);