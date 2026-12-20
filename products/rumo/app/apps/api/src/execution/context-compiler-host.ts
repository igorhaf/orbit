import type {ContextManifest} from './context-manifest';
import {contextCompilerPolicyFromEnvironment,compilerPolicyForEnvironment} from '../application/context-compiler-policy';

export function contextCompilerPolicyFromHost(env:NodeJS.ProcessEnv=process.env){return contextCompilerPolicyFromEnvironment(env);}
export function compilerPolicyForManifest(manifest:ContextManifest|null,env:NodeJS.ProcessEnv=process.env){return compilerPolicyForEnvironment(manifest,env);}
