import {consumers,registeredSchemas,envelope} from './ucs-contract.mjs';

export const contextScope = {runtimeId:'prod',projectId:'project',workspaceId:'group',repositoryId:'orbit',environment:'dev'};
export const authorityPin={id:'review',version:1,hash:'a'.repeat(64)};
export function exampleMetadata(overrides={}) {
  return {
    id:'card-1',version:1,scope:contextScope,origin:{producer:'prod',source:'cards'},
    authority:[authorityPin],dependencies:[],approval:'approved',
    observedAt:'2025-01-01T00:00:00.000Z',expiresAt:'2090-01-01T00:00:00.000Z',
    visibility:{actors:['reviewer'],products:['prod','dev','rumo'],consumers},...overrides,
  };
}
export function samples() {
  return registeredSchemas().map(({type,example})=>envelope(exampleMetadata({id:'example-'+type}),type,example));
}
