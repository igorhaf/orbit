import {EXTERNAL_PROJECT_SPIDER_ID,externalProjectSpiderCapabilities} from './spider-contract';
import type {PluginDefinition} from '../contract';

/**
 * Rumo host for the same Spider read/write contract as Forge. Its account
 * scope is deliberate: OLX sessions and resulting requests belong to one
 * Rumo account, while Forge's public discovery jobs are workspace-owned.
 * Rumo installs only the primitives here; the OLX child owns the mounted UI/API.
 */
export const externalProjectSpiderPlugin:PluginDefinition={
 id:EXTERNAL_PROJECT_SPIDER_ID,name:'Rastreio de projetos externos',version:'1.0.0',scope:'account',
 description:'Componente base de interação web limitada; subplugins declaram os fluxos e o escopo de autorização próprios.',
 capabilities: externalProjectSpiderCapabilities,
};
