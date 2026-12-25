import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';

// Execute the shipped React handler. Only the authenticated transport, plugin
// availability and modal shell are supplied by the isolated fixture.
export function renderEnvironments(root,initial,submit){
  const require=createRequire(join(root,'workspace/app/package.json'));
  const ts=require('typescript');
  const page=join(root,'workspace/app/apps/web/plugins/environment-management/EnvironmentsPage.tsx');
  const {outputText}=ts.transpileModule(readFileSync(page,'utf8'),{fileName:page,compilerOptions:{
    module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX
  }});
  const state=[],updates=[],submissions=[];
  let index=0;
  const imports={
    react:{
      useState:value=>{
        const at=index++;
        if(state.length<=at)state[at]=value?.environments?initial:value;
        return [state[at],value=>{state[at]=value;}];
      },
      useCallback:callback=>callback,useEffect:()=>{}
    },
    'react/jsx-runtime':require('react/jsx-runtime'),
    'lucide-react':require('lucide-react'),
    '@/components/access-shell':{AccessShell:({children})=>children,accessPanel:'panel',accessButton:'button'},
    '@/components/ui':{useConfirmModal:()=>({confirm:(dialog,fn)=>{updates.push(dialog.title);return fn();}})},
    '@/lib/plugin-availability':{usePluginAvailability:()=>({enabled:()=>true,ready:true})},
    '@/lib/api-client':{api:async()=>initial,send:async(path,method,body)=>{
      assert.equal(method,'POST');
      assert.equal(path,'/environment-management/applications/orbit-dev/actions');
      assert.deepEqual(body,{action:'restart'});
      const response=await submit(body.action,body);
      submissions.push(response);
      return response;
    }}
  };
  const module={exports:{}};
  Function('module','exports','require',outputText)(module,module.exports,name=>{
    assert.ok(Object.hasOwn(imports,name),name);
    return imports[name];
  });
  const render=()=>{index=0;return module.exports.default();};
  const tree=render();
  const walk=function*(node){
    if(Array.isArray(node)){for(const part of node)yield*walk(part);}
    else if(node?.props){yield node;yield*walk(node.props.children);}
  };
  const button=[...walk(tree)].find(element=>element.type==='button' && element.props.children==='Reiniciar');
  const html=()=>require('react-dom/server').renderToStaticMarkup(render());
  return {button,updates,submissions,html};
}
