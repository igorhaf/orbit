import {createHash} from 'node:crypto';

export type ForgeRunDispatch={
  sourceRuntime:'prod';sourceRunId:string;sourceCardId:string;sourceProjectId:string;actorId:string;
  cardRevision:number;developmentFacetRevision:number;developmentFacetHash:string;contextManifestId:string;contextManifestHash:string;promptHash:string;dispatchDigest:string;
  title:string;prompt:string;workingDirectory:string;action:'analyze'|'implement-feature'|'review-code';
  permissions:string[];writeScope?:string[];
};

function canonical(value:unknown):string{
  if(Array.isArray(value))return `[${value.map(canonical).join(',')}]`;
  if(value&&typeof value==='object')return `{${Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,item])=>`${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`;
  return JSON.stringify(value);
}
export function forgeRunDispatchDigest(value:ForgeRunDispatch){
  const body:Partial<ForgeRunDispatch>={...value};
  delete body.dispatchDigest;
  return createHash('sha256').update(canonical(body)).digest('hex');
}
