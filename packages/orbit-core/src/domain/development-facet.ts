import {isDeepStrictEqual} from 'node:util';

export type CardFacet = 'management' | 'development';
export type CardFacetOrigin = 'manual' | 'migration' | 'reconciliation' | 'forge-reconciliation';
export type DevelopmentFacetSnapshot = {
 revision:number;
 content_hash:string;
 content:Record<string,unknown>;
 origin:string;
 provenance:Record<string,unknown>;
};

export function developmentSnapshotIssue(snapshot:DevelopmentFacetSnapshot|null,expectedRevision:number,expectedSnapshot?:DevelopmentFacetSnapshot):string|null {
 if(!snapshot || !Number.isSafeInteger(snapshot.revision) || snapshot.revision<1 || snapshot.revision!==expectedRevision || !/^[a-f0-9]{64}$/.test(snapshot.content_hash) || expectedSnapshot && !isDeepStrictEqual(snapshot,expectedSnapshot)) {
  return 'A faceta Desenvolvimento está ausente, inválida ou mudou desde a revisão solicitada.';
 }
 const {objective,expected_result,acceptance_criteria}=snapshot.content;
 const nonempty=(value:unknown)=>typeof value==='string' && Boolean(value.trim());
 if(!nonempty(objective) || !nonempty(expected_result) || !(nonempty(acceptance_criteria) || Array.isArray(acceptance_criteria) && acceptance_criteria.length>0 && acceptance_criteria.every(nonempty))) {
  return 'A faceta Desenvolvimento exige objetivo, resultado esperado e critérios de aceitação.';
 }
 return null;
}

export function developmentDemand(snapshot:DevelopmentFacetSnapshot):string {
 const fields=['description','functional_guidance','objective','expected_result','acceptance_criteria','components','dependencies'];
 const content=Object.fromEntries(fields.filter(field=>Object.hasOwn(snapshot.content,field)).map(field=>[field,snapshot.content[field]]));
 return `## Desenvolvimento (revisão ${snapshot.revision})\n${JSON.stringify(content,null,2)}`;
}
