import {ExecutorRegistry} from './registries';
import {CodexExecutor} from './codex-executor';
import {PluginActionExecutor} from './plugin-action-executor';

import type {ProviderProcessObserver} from '../ports/provider-process-observation';
import type {ExecutorComposition} from './host-operations';
export {EXECUTOR_COMPOSITION} from './host-operations';
export type {ExecutorComposition} from './host-operations';

/** Default host composition. Product hosts can inject an alternative registered set. */
export function composeExecutionAdapters(plugins:Parameters<ExecutorComposition>[0],notifications:Parameters<ExecutorComposition>[1],observer?:ProviderProcessObserver):ReturnType<ExecutorComposition>{
  const executors=new ExecutorRegistry();
  executors.register(new CodexExecutor(()=>plugins.isEnabled('ai'),observer));
  executors.register(new PluginActionExecutor(plugins,notifications));
  return executors;
}
