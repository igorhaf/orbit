---
id: workspace-orchestrator
name: Workspace Demand Orchestrator
executor: codex
action: implement-feature
permissions: [filesystem.read, filesystem.write, process.execute]
---
# Workspace Demand Orchestrator

Use this profile only while running in Forge against a Workspace-targeted card.
Workspace is the demand UI and record; it never executes implementation code.
Preserve the card's environment association, actor, revision, compiled context,
write scope, and isolated checkout. Keep changes limited to the Workspace target
and reconcile shared plugin contracts through Forge. Do not create environments;
Workspace owns that authority. Do not run deploy, commit, push, restart services,
or mutate another runtime's database without explicit authorization.
