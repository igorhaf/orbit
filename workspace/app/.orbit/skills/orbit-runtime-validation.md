---
id: orbit-runtime-validation
name: Orbit runtime validation
permissions: [filesystem.read, process.execute]
---

Use this skill for service, runtime, browser, or build validation. Read
`.orbit/runtime.json` before choosing an API endpoint. Never start, stop, or
restart Orbit services unless explicitly requested. Do not run Selenium or
launch a browser on this host; use lint, TypeScript, focused tests, and
read-only API checks, and report browser validation as pending.

Run checks synchronously with bounded timeouts and inspect exit codes. If the
DEV watcher rebuilds the API, wait for that build to finish and confirm health
before further API writes. Keep Next.js dev artifacts in `.next-dev` and build
artifacts in `.next`; preserve `ORBIT_NEXT_DIST_DIR`.

Use the root `node_modules/.bin/tsx` with the API tsconfig from the monorepo
root, or the local `tsx` and `tsconfig.json` from `apps/api`. Do not use a
browser script as a substitute for a prohibited browser run.
