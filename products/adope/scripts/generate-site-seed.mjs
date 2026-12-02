import fs from 'node:fs';

const bundle = JSON.parse(fs.readFileSync(new URL('../app/apps/web/data/adope-site-defaults.json', import.meta.url), 'utf8'));
const media = new Map();

function collectMedia(value) {
  if (Array.isArray(value)) return value.forEach(collectMedia);
  if (!value || typeof value !== 'object') return;
  if (typeof value.src === 'string' && value.src.startsWith('/images/')) media.set(value.src, value);
  Object.values(value).forEach(collectMedia);
}

const quote = value => value.replaceAll("'", "''");
collectMedia(bundle.content);
let sql = `-- Initial editorial composition for the Adopê public site. Existing CMS content is preserved.
INSERT INTO plugin_settings(plugin_id,enabled) VALUES
 ('cms-toolkit',true),('cms-content',true),('cms-media',true),('cms-taxonomy',true),('cms-navigation',true),('cms-templates',true),
 ('crm-toolkit',true),('crm-leads',true),('adope-site',true)
ON CONFLICT(plugin_id) DO UPDATE SET enabled=EXCLUDED.enabled,updated_at=now();
INSERT INTO cms_templates(name,slug,layout) VALUES
 ('Página inicial Adopê','adope-home','{"type":"adope-home","regions":["hero","about","formation","agenda","membership","knowledge","faq","footer"]}'::jsonb)
ON CONFLICT(slug) DO NOTHING;
`;

for (const asset of media.values()) {
  sql += `INSERT INTO cms_media(name,url,mime_type,alt_text)
SELECT '${quote(asset.caption)}','${quote(asset.src)}','image/jpeg','${quote(asset.alt)}'
WHERE NOT EXISTS (SELECT 1 FROM cms_media WHERE url='${quote(asset.src)}');
`;
}

sql += `INSERT INTO cms_entries(kind,title,slug,excerpt,content,status,template_slug)
VALUES ('page','Página inicial Adopê','home','Site institucional da Associação de Doulas de Pernambuco',
 $adope_site$${JSON.stringify(bundle)}$adope_site$,'published','adope-home')
ON CONFLICT(slug) DO NOTHING;
INSERT INTO cms_terms(name,slug,type) VALUES ('Institucional','institucional','category')
ON CONFLICT(type,slug) DO NOTHING;
INSERT INTO cms_entry_terms(entry_id,term_id)
SELECT e.id,t.id FROM cms_entries e JOIN cms_terms t ON t.type='category' AND t.slug='institucional'
WHERE e.slug='home' ON CONFLICT DO NOTHING;
INSERT INTO cms_menus(name,location) VALUES ('Navegação principal','primary')
ON CONFLICT(location) DO NOTHING;
`;

for (const article of bundle.articles) {
  const body = Array.isArray(article.body) ? article.body.join('\n\n') : '';
  const imageUrl = bundle.content.media.articles[article.slug]?.src || bundle.content.media.hero.src;
  const category = article.category || 'Conversas';
  const categorySlug = category.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  sql += `INSERT INTO cms_terms(name,slug,type) VALUES ('${quote(category)}','${categorySlug}','category')
ON CONFLICT(type,slug) DO NOTHING;
INSERT INTO cms_entries(kind,title,slug,excerpt,featured_media_id,content,status,template_slug)
SELECT 'post','${quote(article.title)}','${quote(article.slug)}','${quote(article.summary || '')}',
 (SELECT id FROM cms_media WHERE url='${quote(imageUrl)}' LIMIT 1),
 $adope_article$${body}$adope_article$,'published','post-default'
ON CONFLICT(slug) DO NOTHING;
INSERT INTO cms_entry_terms(entry_id,term_id)
SELECT e.id,t.id FROM cms_entries e JOIN cms_terms t ON t.type='category' AND t.slug='${categorySlug}'
WHERE e.slug='${quote(article.slug)}' ON CONFLICT DO NOTHING;
`;
}

for (const [position, [label, url]] of [
  ['A associação', '#sobre'],
  ['Formação', '#formacao'],
  ['Agenda', '#agenda'],
  ['Saberes', '#saberes'],
].entries()) {
  sql += `INSERT INTO cms_menu_items(menu_id,label,url,position)
SELECT id,'${label}','${url}',${position} FROM cms_menus
WHERE location='primary' AND NOT EXISTS (
 SELECT 1 FROM cms_menu_items WHERE menu_id=cms_menus.id AND url='${url}'
);
`;
}

fs.writeFileSync(new URL('../app/apps/api/sql/migrations/326_adope_public_site_seed.sql', import.meta.url), sql);
