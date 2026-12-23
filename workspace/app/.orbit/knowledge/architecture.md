# Orbit architecture

This file is a short index, not a second architecture contract. The canonical
prompt contract is `packages/orbit-core/src/orbit-architecture-prompt.ts`;
`apps/api/src/orbit-architecture-prompt.ts` in each runtime is its managed
projection. Runtime field contracts are defined by the shared Orbit Core
package and projected into each API.

Orbit is a plugin-based monorepo. Workspace provides the UI and dispatches code
work to Forge; Forge is the code executor. Cards support primary hierarchy and
many-to-many live context references. Prompt context is selected and compiled
with provenance, scope, and budgets; it is not an unbounded copy of project
history.

The Orbit MCP is the host-authorized, read-only Context Bridge for selected
context and knowledge capabilities. It is not a general-purpose MCP catalog or
an authorization source. Its implementation is in `apps/api/src/execution/`.
Consult the relevant contract or implementation for exact behavior; do not
infer capabilities from this summary.
