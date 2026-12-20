import type {ContextManifest,ContextManifestIdentity,ContextSource} from '../execution/context-manifest';
import type {ContextCompileBlock} from '../execution/context-compiler';

export type MemorySelection={schemaVersion:1;cutoff:string};
export type MemoryRow={id:string;queue:'card_runs'|'card_ai_runs';run_id:string;status:string;finished_at:Date;manifest:ContextManifest;integrity_hash:string;model:string|null;agent:string|null};
export type OperationalMemoryResult={sources:ContextSource[];blocks:ContextCompileBlock[];metadata:MemorySelection&{selectedCount:number;candidateCount:number;limit:number}};
/** The reader supplies only authorized previous terminal manifests, ordered and bounded by limit. */
export type OperationalMemorySource=(scope:ContextManifestIdentity,selection:MemorySelection,limit:number)=>Promise<MemoryRow[]>;
export type OperationalMemoryReader=(scope:ContextManifestIdentity,selection:MemorySelection|null)=>Promise<OperationalMemoryResult|null>;
