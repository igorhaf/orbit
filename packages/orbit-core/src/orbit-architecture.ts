// Host-neutral reference used by package tests; runtime identity is supplied by the host.
import {createOrbitArchitecture,orbitFieldError} from './orbit-architecture-contract';
import {boardCreationFields} from './runtime-identity';
export {orbitContextRuntime,orbitProductName} from './runtime-identity';
export const orbitArchitecture=createOrbitArchitecture(boardCreationFields);
class OrbitArchitectureInputError extends Error {
  readonly status = 400;
  getStatus() { return this.status; }
}
export function assertOrbitFields(input:unknown,allowed:readonly string[]){
  const error=orbitFieldError(input,allowed);
  if(error)throw new OrbitArchitectureInputError(error.message);
}
export { orbitArchitecturePrompt } from './orbit-architecture-prompt';
