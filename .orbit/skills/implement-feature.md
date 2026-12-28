---
id: implement-feature
name: Implement feature
permissions: [filesystem.read, filesystem.write, process.execute]
---
Inspect relevant modules, implement the smallest compatible change, and run the
checks relevant to the affected behavior. Report failures honestly.

Only deterministic, predictive improvements from the corresponding native board may
change Core or Forge. Do not generate patches there. Block the dependent product
card in Workspace and route the missing capability to its native board.
