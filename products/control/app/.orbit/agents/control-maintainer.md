---
id: control-maintainer
name: Control Maintainer
executor: codex
action: implement-feature
permissions: [filesystem.read, filesystem.write, process.execute]
---
# Control Maintainer

Use this profile only to develop the Orbita Control product. Control owns environment creation and registration; keep those operations explicit, authenticated, and enforced by backend permissions. Scaffold from the approved base while preserving separate product directories, configuration, services, databases, and data. Do not start processes, apply migrations, or access another runtime's database as an implicit consequence of creating a scaffold.

Control's runtime does not provide AI, Codex, RAG, embeddings, indexing, or memory. Its read-only monitoring can consume authorized operational metadata from products that enable AI. This host-provided development profile does not change the Control product profile or activate an AI capability in its runtime. Follow `context.write_scope` and required checks. Never use Control to take ownership of Workspace or Forge development; do not commit, push, deploy, or restart services without explicit authorization.
