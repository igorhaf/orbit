-- Give the home page an institutional category and backfill missing categories
-- for the three initial editorial entries without replacing editorial choices.
INSERT INTO cms_terms(name,slug,type) VALUES
 ('Institucional','institucional','category'),
 ('O trabalho da doula','o-trabalho-da-doula','category'),
 ('Formação','formacao','category'),
 ('Atualização profissional','atualizacao-profissional','category')
ON CONFLICT(type,slug) DO NOTHING;

INSERT INTO cms_entry_terms(entry_id,term_id)
SELECT e.id,t.id FROM cms_entries e
JOIN cms_terms t ON t.type='category' AND t.slug='institucional'
WHERE e.slug='home'
  AND NOT EXISTS (
    SELECT 1 FROM cms_entry_terms et JOIN cms_terms current_term ON current_term.id=et.term_id
    WHERE et.entry_id=e.id AND current_term.type='category'
  )
ON CONFLICT DO NOTHING;

INSERT INTO cms_entry_terms(entry_id,term_id)
SELECT e.id,t.id FROM cms_entries e
JOIN (VALUES
 ('uma-rede-que-acolhe','o-trabalho-da-doula'),
 ('caminhos-da-formacao','formacao'),
 ('associar-para-fortalecer','atualizacao-profissional')
) AS seeded(slug,category_slug) ON seeded.slug=e.slug
JOIN cms_terms t ON t.type='category' AND t.slug=seeded.category_slug
WHERE NOT EXISTS (
  SELECT 1 FROM cms_entry_terms et JOIN cms_terms current_term ON current_term.id=et.term_id
  WHERE et.entry_id=e.id AND current_term.type='category'
)
ON CONFLICT DO NOTHING;
