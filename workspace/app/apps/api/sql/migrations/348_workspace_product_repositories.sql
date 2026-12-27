CREATE TABLE IF NOT EXISTS workspace_product_repositories (
  component_id text PRIMARY KEY CHECK (component_id IN ('workspace','forge','core','gastro-oceanica','rumo')),
  checkout_path text NOT NULL,
  remote_url text,
  dev_branch text NOT NULL,
  hom_branch text NOT NULL,
  prod_branch text NOT NULL,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (length(dev_branch) BETWEEN 1 AND 128),
  CHECK (length(hom_branch) BETWEEN 1 AND 128),
  CHECK (length(prod_branch) BETWEEN 1 AND 128),
  CHECK (dev_branch <> hom_branch AND dev_branch <> prod_branch AND hom_branch <> prod_branch)
);

INSERT INTO workspace_product_repositories(component_id,checkout_path,remote_url,dev_branch,hom_branch,prod_branch) VALUES
  ('workspace','products/workspace',NULL,'workspace-dev','workspace-hom','workspace'),
  ('forge','products/forge',NULL,'forge-dev','forge-hom','forge'),
  ('core','products/core',NULL,'core-dev','core-hom','core'),
  ('gastro-oceanica','products/gastro-oceanica',NULL,'gastro-oceanica-dev','gastro-oceanica-hom','gastro-oceanica'),
  ('rumo','products/rumo',NULL,'rumo-dev','rumo-hom','rumo')
ON CONFLICT(component_id) DO NOTHING;
