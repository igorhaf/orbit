---
id: orbit-agent-context
name: Orbit agent and skill selection
permissions: [filesystem.read]
---

Use this skill when changing agent resolution or project/card skill configuration.
The pinned agent for the same card revision wins first. Otherwise the project
policy applies, with manual selection forced ahead of automatic strategies;
the default order is deterministic rules, previous successful agent, configured
default, semantic suggestion, then fallback. Board policy can override project
order and rules. Deterministic keyword rules require every listed keyword and
must satisfy the declared executor, action, and permission selectors.

Skills are additive: the prompt considers project defaults, execution defaults,
the selected agent's declared skills, and card-selected skills, then removes
duplicates. A card skill selection does not replace project or agent defaults.
Explicitly required skills fail closed when permissions are missing; optional
default skills may be omitted for read-only Codex actions. Keep default skills
small and move task-specific material to opt-in skills.

Keep agents focused on responsibility and acceptance criteria. Put reusable
instructions in skills, set each skill's minimum required permissions, and
configure deterministic agent selection only for narrow, stable task signals.
Do not use semantic or keyword selection as authorization.
