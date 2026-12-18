import type {PluginDefinition} from '../contract';
export const codexIdePlugin:PluginDefinition={
 id:'codex-ide',name:'Codex na Orbita',version:'2.4.0',
 description:'Reconciliação de demandas e contexto, histórico de cards e execução de código pelo Forge a partir do card.',
 dependencies:['ai'],handlesRoute:path=>/^\/codex-ide(?:\/|$)/.test(path),
 routePermission:(_path,method)=>['GET','HEAD'].includes(method)?'codex.ide.read':'codex.ide.write',
 capabilities:[{id:'codex.ide',name:'Conversar com Codex',permissions:['codex.ide.read','codex.ide.write']},{id:'codex.ide.full',name:'Permitir acesso completo do Codex ao servidor',permissions:['codex.ide.full']}],
};
