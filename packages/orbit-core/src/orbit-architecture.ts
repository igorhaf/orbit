// Host-neutral reference used by package tests; runtime identity is supplied by the host.
import {createOrbitArchitecture,orbitFieldError} from './orbit-architecture-contract';
export const orbitContextRuntime = process.env.ORBIT_TEST_RUNTIME || 'unknown';
export const orbitProductName = 'Orbita';
export const orbitArchitecture=createOrbitArchitecture(['title','background','workspace_id','project_environment_id','project_environment_name'] as const);
class OrbitArchitectureInputError extends Error {
  readonly status = 400;
  getStatus() { return this.status; }
}
export function assertOrbitFields(input:unknown,allowed:readonly string[]){
  const error=orbitFieldError(input,allowed);
  if(error)throw new OrbitArchitectureInputError(error.message);
}
export { orbitArchitecturePrompt } from './orbit-architecture-prompt';
