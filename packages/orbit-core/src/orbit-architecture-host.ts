import {HttpException} from '@nestjs/common';
import {createOrbitArchitecture,orbitFieldError} from './orbit-architecture-contract';
import {boardCreationFields} from './runtime-identity';
export {orbitContextRuntime,orbitProductName} from './runtime-identity';
export const orbitArchitecture=createOrbitArchitecture(boardCreationFields);
export function assertOrbitFields(input:unknown,allowed:readonly string[]){
  const error=orbitFieldError(input,allowed);
  if(error)throwOrbitFieldError(error);
}
export {orbitArchitecturePrompt} from './orbit-architecture-prompt';

export function throwOrbitFieldError(error:{message:string;plain:boolean}):never{
  throw new HttpException(error.plain?error.message:{message:error.message},400);
}
