import {createRequire} from 'node:module';
import {supervisor} from './stable-sources.mjs';
import {stable} from './host-sources.mjs';
import {safePath} from './shared.mjs';
import {runtimeModulePath} from './runtime-module-dependencies.mjs';

const require=createRequire(import.meta.url);
const core={id:'@orbit/core-source',path:stable.core};
export const lexical=require(safePath(supervisor,runtimeModulePath('knowledge-lexical',core)));
export const knowledgeContract=require(safePath(supervisor,runtimeModulePath('knowledge-record-contract',core)));
