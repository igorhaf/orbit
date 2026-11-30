import { orbitProductName } from '../orbit-architecture';
import { simulatedDemoContext as coreSimulationContext } from './profile-simulation-core';
import type { DemoProfile } from './profile-simulation-core';

export type { DemoProfile } from './profile-simulation-core';
export { simulatedSubjectId } from './profile-simulation-core';

/** Runtime adapter; the shared Core owns permission-filtered synthetic fixtures. */
export function simulatedDemoContext(profile: DemoProfile, effectivePermissions = profile.permissions) {
  return coreSimulationContext(profile, effectivePermissions, orbitProductName);
}
