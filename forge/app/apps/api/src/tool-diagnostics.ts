import {redact} from './adapters/execution-secret-redaction';
import {diagnoseToolFailures as diagnose,type ToolRunInput,type ToolProblem} from './application/tool-diagnostics';

export type {ToolCommandActivity,ToolRunInput,ToolProblem} from './application/tool-diagnostics';
export function diagnoseToolFailures(run:ToolRunInput):ToolProblem[]{return diagnose(run,redact)}
export function diagnoseToolFailure(run:ToolRunInput):ToolProblem|null{return diagnoseToolFailures(run)[0]||null;}
