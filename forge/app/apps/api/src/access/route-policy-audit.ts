import { Controller, Get, Inject, Req } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { AccessService, deny, type AccessRequest } from './access';
import { PluginRegistry } from '../execution/registries';

type MountedRoute = { method:string; path:string };
type ExpressLayer = { route?: { path?:unknown; methods?:Record<string,boolean> } };
const httpMethods=['GET','HEAD','POST','PUT','PATCH','DELETE','OPTIONS'];
const syntheticId='10000000-0000-4000-8000-000000000001';

/** Inspect registered Express routes after Nest initialization. Middleware-only
 * service handlers remain a separate inventory and do not appear here. */
export function mountedHttpRoutes(instance: { _router?:{stack?:ExpressLayer[]};router?:{stack?:ExpressLayer[]} }) {
  const stack=(instance._router??instance.router)?.stack;
  if(!Array.isArray(stack))throw new Error('Mounted HTTP route inventory unavailable.');
  const routes=new Map<string,MountedRoute>();
  let unsupported=0;
  for(const layer of stack){
    if(!layer.route)continue;
    const paths=Array.isArray(layer.route.path)?layer.route.path:[layer.route.path];
    const methods=layer.route.methods??{};
    for(const path of paths){
      if(typeof path!=='string'){unsupported++;continue;}
      const available=methods._all?httpMethods:Object.keys(methods).filter(method=>methods[method]).map(method=>method.toUpperCase());
      for(const method of available)routes.set(method+' '+path,{method,path});
    }
  }
  // Express dispatches HEAD through GET when no explicit HEAD handler exists.
  for(const route of [...routes.values()])if(route.method==='GET'&&!routes.has('HEAD '+route.path)){
    routes.set('HEAD '+route.path,{method:'HEAD',path:route.path});
  }
  return { routes:[...routes.values()].sort((a,b)=>a.path.localeCompare(b.path)||a.method.localeCompare(b.method)),unsupported };
}

type CatalogSpecialization = { id:string; kinds:string[] };
export function routePolicySamples(path:string,plugins:readonly CatalogSpecialization[],scopeTypes:readonly string[]=[]){
  const params=[...new Set([...path.matchAll(/:([A-Za-z_][A-Za-z0-9_]*)/g)].map(match=>match[1]))];
  const pluginParam=params.find(name=>/^plugin(?:Id|_id)?$/i.test(name))??(path.startsWith('/plugins/:id')&&params.includes('id')?'id':undefined);
  const kindParam=params.find(name=>/^(?:kind|recordKind|record_kind)$/i.test(name));
  const scopeParam=path.startsWith('/access/scopes/')?params.find(name=>name==='type'||name==='scopeType'):undefined;
  const providerParam=params.find(name=>/^provider(?:Id)?$/i.test(name));
  const defaultValues=Object.fromEntries(params.map(name=>[name,/^(?:slug|key|name)$/i.test(name)?'orbit-audit':syntheticId]));
  const specializations:Record<string,string>[]=[];
  if(pluginParam){
    if(kindParam){
      for(const plugin of plugins)for(const kind of plugin.kinds)specializations.push({[pluginParam]:plugin.id,[kindParam]:kind});
    }else for(const plugin of plugins)specializations.push({[pluginParam]:plugin.id});
  }
  if(scopeParam)for(const type of scopeTypes)specializations.push({[scopeParam]:type});
  if(providerParam)for(const provider of ['google','microsoft','github','gmail','outlook_mail'])specializations.push({[providerParam]:provider});
  if(!specializations.length)specializations.push({});
  const samples=[...new Set(specializations.map(variant=>{
    const values={...defaultValues,...variant};
    return path.replace(/:([A-Za-z_][A-Za-z0-9_]*)/g,(_,name)=>values[name]).replace(/[{}]/g,'');
  }))];
  const unresolved=samples.some(sample=>/[:*?()[\]{}]/.test(sample));
  return { samples:unresolved?[]:samples,unresolved };
}

@Controller('access')
export class RoutePolicyAuditController {
  constructor(
    @Inject(AccessService) private readonly access:AccessService,
    @Inject(PluginRegistry) private readonly registry:PluginRegistry,
    @Inject(HttpAdapterHost) private readonly adapter:HttpAdapterHost,
  ) {}

  @Get('route-policy-audit')
  async audit(@Req() req:AccessRequest){
    if(!(await this.access.account(req.orbitActor!)).is_root)deny();
    await this.access.require(req.orbitActor!,'access.manage');
    const {routes,unsupported}=mountedHttpRoutes(this.adapter.httpAdapter.getInstance());
    const plugins=this.registry.catalog().map(plugin=>({id:plugin.id,kinds:Object.keys(plugin.contributions.recordKinds||{})}));
    const observations=routes.map(route=>{
      const {samples,unresolved}=routePolicySamples(route.path,plugins,this.access.routePolicyScopeTypes());
      return {...route,unresolved,cases:samples.map(path=>({path,...this.access.observeRoutePolicy(path,route.method)}))};
    });
    return {
      schemaVersion:1,
      observedAt:new Date().toISOString(),
      routeCount:routes.length,
      unsupported,
      unresolved:observations.filter(route=>route.unresolved).length,
      caseCount:observations.reduce((count,route)=>count+route.cases.length,0),
      signedMiddleware:this.access.signedRouteInventory(),
      routes:observations,
    };
  }
}
