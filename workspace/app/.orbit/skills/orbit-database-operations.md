---
id: orbit-database-operations
name: Orbit database operations
permissions: [filesystem.read, process.execute]
---

Use this skill only for schema, migration, or backup tasks. Inspect
`information_schema.columns` before ad hoc SQL. The migration registry is
`schema_migrations(version, checksum, applied_at)`; query `version`, not
`name`. Keep SQL parameterized and never print or pass database credentials on
the command line. Checklists have `position`, not `created_at`; checklist items
also use `position` for ordering.

Run migrations through the repository entry point so its backup and seed steps
remain intact. For host-side PostgreSQL tests, use the configured isolated test
runner and the existing DEV database host only when it is available; do not
start or restart services. Before a host migration, verify the backup directory
mapping. If cloud backup is a configured prerequisite, require successful
upload evidence before applying schema. Preserve the local encrypted backup if
upload fails.

After a schema change, run focused migration and compatibility checks, then the
required build/test gates. Report unavailable external prerequisites precisely.
