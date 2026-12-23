---
name: orbit-development
description: Develop Orbit features with task-scoped architecture, product, validation, and agent guidance.
---

# Orbit Development

Keep the active task small and use the current Orbit code and authenticated API contract as sources of truth. Preserve unrelated work, reject unknown mutation fields, and do not infer product fields or behavior.

Load only the reference that matches the task; skip the others:

- Board/card hierarchy, layouts, card types, or views: [cards-and-boards.md](references/cards-and-boards.md).
- Implementation, write scope, checks, plugins, or responsive UI: [implementation-and-validation.md](references/implementation-and-validation.md).
- Shared packages, Forge/Workspace/Core responsibilities, or persistent instruction changes: [monorepo-and-runtime.md](references/monorepo-and-runtime.md).
- Product experience, simulated roles, AI context, RAG, cache, or MCP: [product-experience-and-ai.md](references/product-experience-and-ai.md).
- Delegation: [agent-delegation.md](references/agent-delegation.md).

Before implementation, inspect the relevant current implementation and applicable reference. Validate only affected flows and report evidence and remaining gaps. Do not commit, deploy, publish, or change service lifecycle without explicit authorization.
