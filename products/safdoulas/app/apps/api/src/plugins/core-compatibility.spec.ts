import test from 'node:test';
import assert from 'node:assert/strict';
import {assertCoreCompatibility} from './core-compatibility';
import {PluginRegistry} from '../execution/registries';
import {definePlugin} from './sdk';
test('existing plugins inherit a conservative major-version compatibility boundary',()=>{assert.doesNotThrow(()=>assertCoreCompatibility({id:'legacy'}));assert.throws(()=>assertCoreCompatibility({id:'legacy'},{version:'2.0.0',pluginApiVersion:1,releaseFormat:1}),/incompatível/)});
test('registration and SDK reject incompatible plugin contracts before execution',()=>{const plugin={id:'future',name:'Future',version:'1.0.0',coreCompatibility:{minVersion:'2.0.0'}};assert.throws(()=>new PluginRegistry().register(plugin),/incompatível/);assert.throws(()=>definePlugin(plugin),/incompatível/);assert.throws(()=>assertCoreCompatibility({id:'invalid',coreCompatibility:{minVersion:'1.0.0',maxExclusive:'0.0.1'}}),/Faixa/)});
