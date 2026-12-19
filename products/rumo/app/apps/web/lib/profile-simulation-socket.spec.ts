import assert from "node:assert/strict";
import test from "node:test";
import { watchOrbitProfileSimulation } from "./session";

test("profile simulation change reconnects sockets with current auth and cleanup detaches listener", () => {
  const eventTarget = new EventTarget();
  const values = new Map<string, string>([["orbit_token", "root-token"], ["orbit_profile_simulation", "reader"]]);
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
  const host = globalThis as unknown as Record<string, unknown>;
  const previousWindow = host.window;
  const previousStorage = host.localStorage;
  Object.defineProperty(globalThis, "window", { configurable: true, value: eventTarget });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  try {
    const calls: string[] = [];
    const socket = {
      auth: {},
      disconnect() { calls.push("disconnect"); return this; },
      connect() { calls.push("connect"); return this; },
    };
    const stop = watchOrbitProfileSimulation(socket);
    values.set("orbit_profile_simulation", "instructor");
    eventTarget.dispatchEvent(new Event("orbit:profile-simulation-changed"));
    assert.deepEqual(calls, ["disconnect", "connect"]);
    assert.deepEqual(socket.auth, { token: "root-token", profileSimulation: "instructor" });
    stop();
    values.set("orbit_profile_simulation", "root");
    eventTarget.dispatchEvent(new Event("orbit:profile-simulation-changed"));
    assert.deepEqual(calls, ["disconnect", "connect"]);
  } finally {
    if (previousWindow === undefined) delete host.window;
    else Object.defineProperty(globalThis, "window", { configurable: true, value: previousWindow });
    if (previousStorage === undefined) delete host.localStorage;
    else Object.defineProperty(globalThis, "localStorage", { configurable: true, value: previousStorage });
  }
});
