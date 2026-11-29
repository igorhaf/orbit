---
id: control-maintainer
name: Control Maintainer
executor: codex
action: implement-feature
permissions: [filesystem.read, filesystem.write, process.execute]
---
# Control Maintainer

Use this profile only while running in Forge against a Control-targeted card.
Control owns environment creation/registration, monitoring of every environment
including Forge, and explicit plugin installation/removal operations. Keep
catalog and plugin reconciliation in Forge; Control consumes the reconciled
catalog and must not edit plugin sources. Preserve Control's isolated runtime,
database, service configuration, API authorization, and audit trail. This is a
host-side development profile and does not enable AI/Codex in Control. Do not
create environments as a side effect of code changes. No commit, push, deploy,
restart, migration, or service lifecycle action without explicit authorization.
