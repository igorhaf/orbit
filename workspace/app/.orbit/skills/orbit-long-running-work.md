---
id: orbit-long-running-work
name: Orbit long-running work
permissions: [filesystem.read, filesystem.write, process.execute]
---

Use this skill for numbered programs, multiple demands, long validations, or
work likely to be interrupted. Work one coherent demand at a time and persist a
bounded checkpoint in `.orbit/planning/<program>/progress.json` with completed
items and evidence, blockers, and exactly one executable next action. Before
resuming, reconcile the checkpoint with live cards, checklists, runtime, and
process state; never replay completed work from memory alone. Record
`recorded_at`, `phase`, `status`, `last_command`, `result`, `blocker`, and
`next_action` in an `execution_checkpoint` object.

Before advancing a numbered program, run its `reconcile-sequence.mjs` and honor
the earliest incomplete item and declared prerequisites. Resolve card IDs from
`plan.json`, not copied notes. After a write, read back the card/checklist and
verification evidence. On actionable failures, fix the smallest cause, avoid
duplicate correction items, and rerun the failed check.

Bound subprocesses and waits. Track the exact process/session and exit status;
do not launch duplicate checks while one is still running. Send brief progress
at verified milestones and leave a durable checkpoint before stopping.
