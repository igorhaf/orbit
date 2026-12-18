-- Keep existing model-keyed cache identities and permit explicitly configured providers.
-- No vector, project, membership or retrieval record is rewritten.
ALTER TABLE orbit_knowledge_embeddings
  DROP CONSTRAINT IF EXISTS orbit_knowledge_embeddings_model_check,
  DROP CONSTRAINT IF EXISTS orbit_knowledge_embeddings_dimensions_check,
  DROP CONSTRAINT IF EXISTS orbit_knowledge_embeddings_embedding_check;
ALTER TABLE orbit_knowledge_embeddings
  ADD CONSTRAINT orbit_knowledge_embeddings_model_identity_check CHECK(model ~ '^[A-Za-z0-9][A-Za-z0-9._:/@-]{0,159}$'),
  ADD CONSTRAINT orbit_knowledge_embeddings_dimensions_range_check CHECK(dimensions BETWEEN 1 AND 4096),
  ADD CONSTRAINT orbit_knowledge_embeddings_vector_shape_check CHECK(jsonb_typeof(embedding)='array' AND jsonb_array_length(embedding)=dimensions);
