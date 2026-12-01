# Rastreio de projetos externos

`external-project-spider` is a reusable, bounded public-page crawler. SaaS-specific taxonomies belong to child plugins. The first child is `iclinic-project-spider`; it uses only categories and evidence rules documented in the existing Gastro project README and feature docs. The cited mapping reports 206 observed rules and 45 inferred items/gaps, but this plugin does not embed or assert content that is not present in the page evidence.

The plugins are registered in Forge and start disabled. Enable the base and a compatible child explicitly before creating a crawl. Jobs are scoped to an authorized Workspace group and persist page hashes, sanitized excerpts, classification drafts, and append-only operational events in the isolated Forge database.

## Limits and review

- HTTP or HTTPS only, standard ports only, exact initial hostname per job, DNS pinning, private/special IP rejection, same-host redirects revalidated, and no URL credentials/query/fragment.
- Maximum depth 3, 80 pages, 512 KB per page, 8 seconds per request, and three redirects. Forms and active content are removed; common email/phone/CPF/CNPJ/credential patterns are redacted.
- Arbitrary public text can still contain names or other PII that a generic parser cannot reliably identify. Evidence remains pending human review and is never sent to Codex until explicitly approved for AI. Review is the privacy boundary for content that cannot be detected mechanically.
- Codex gets excerpts as untrusted reference data through `completeUntrustedText`; shell, unified-exec, code-mode, and code-mode search tools are disabled. The output is a draft only. Every demand remains `review_required` until an explicit approval.
- Approved demands are exposed to Workspace through an authenticated machine-token API; Forge does not write to any Workspace database. The Workspace importer must use the authenticated Workspace API and preserve the evidence URL, excerpt, classification, and review status.

## Forge to Workspace API

Configure `ORBIT_SPIDER_WORKSPACE_API_TOKEN` in Forge and the same value as `ORBIT_SPIDER_FORGE_API_TOKEN` in Workspace. Generate a random token with at least 32 characters.

- `GET /spider-operations/jobs?limit=100&after=<cursor>` returns bounded operational summaries.
- `GET /spider-operations/jobs/:id/logs?after=<cursor>` returns safe operational events without source bodies or URLs.
- `POST /spider-operations/jobs/:id/actions` accepts `{ "action": "retry" | "intervene", "reason": "..." }`.
- `GET /spider-operations/jobs/:id/demands` returns structured proposals. `reviewStatus` is `proposed` until approved; `confidence` is `null` because no calibrated score is produced.
- `POST /spider-operations/jobs/:id/demands/:demandId/approve` accepts `{ "reason": "..." }`. It requires the linked evidence to be reviewed and does not import cards.

Operational endpoints accept only the dedicated bearer token; they do not use an end-user bearer or grant access to other Forge routes.
