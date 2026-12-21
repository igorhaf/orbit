import {validateConfig as validate,projectDefaults as defaults,ExecutionConfigurationFieldError} from '../domain/execution-configuration';
import {throwOrbitFieldError} from '../orbit-architecture';
export {mergeConfig,configOverrides,globalDefaults} from '../domain/execution-configuration';

// Compatibility entry point for hosts using the HTTP field-validation contract.
export function validateConfig(input:unknown){
  try{return validate(input)}catch(error){if(error instanceof ExecutionConfigurationFieldError)throwOrbitFieldError(error);throw error}
}
export function projectDefaults(input:unknown){
  try{return defaults(input)}catch(error){if(error instanceof ExecutionConfigurationFieldError)throwOrbitFieldError(error);throw error}
}
