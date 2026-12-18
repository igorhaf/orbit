import {ExecutorRegistry,type PluginRegistry} from './registries';
import {CodexExecutor} from './codex-executor';
import {PluginActionExecutor} from './plugin-action-executor';
import type {PluginNotifications} from '../plugins/notifications';

export const EXECUTOR_COMPOSITION=Symbol('ORBIT_EXECUTOR_COMPOSITION');
export type ExecutorComposition=(plugins:PluginRegistry,notifications:PluginNotifications)=>ExecutorRegistry;

/** Default host composition. Product hosts can inject an alternative registered set. */
export const composeExecutionAdapters:ExecutorComposition=(plugins,notifications)=>{
  const executors=new ExecutorRegistry();
  executors.register(new CodexExecutor(()=>plugins.isEnabled('ai')));
  executors.register(new PluginActionExecutor(plugins,notifications));
  return executors;
};
