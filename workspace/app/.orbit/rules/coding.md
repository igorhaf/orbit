# Coding rules

Preserve the existing architecture, user changes, IDs, and data. Make focused
changes and validate inputs, authorization, and resource ownership at API
boundaries. Use parameterized SQL. Load only task-relevant context and never
read or expose secrets. Run the checks that cover the changed behavior and
report only results that were actually verified.

Load an optional operational skill only when the task needs it:

- Board/card planning API work: `orbit-board-operations`.
- Database schema, migration, or backup work: `orbit-database-operations`.
- Multi-demand or interruption-prone work: `orbit-long-running-work`.
- Runtime, service, browser, or build validation: `orbit-runtime-validation`.
