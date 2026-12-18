import {ExecutorRegistry} from './registries';
import {CodexExecutor} from './codex-executor';
import {PluginActionExecutor} from './plugin-action-executor';

import type {ExecutorComposition} from './host-operations';
export {EXECUTOR_COMPOSITION} from './host-operations';
export type {ExecutorComposition} from './host-operations';

/** Default host composition. Product hosts can inject an alternative registered set. */
export const composeExecutionAdapters:ExecutorComposition=(plugins,notifications)=>{
  const executors=new ExecutorRegistry();
  executors.register(new CodexExecutor(()=>plugins.isEnabled('ai')));
  executors.register(new PluginActionExecutor(plugins,notifications));
  return executors;
};
