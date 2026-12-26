// Only a trusted host provisions bindings. An operator can select a published
// connection, but cannot submit an endpoint, a secret, a model or a new scope.
export function controlConnections(manager,bindings,catalog){
  const registry=new Map();
  for(const binding of bindings){
    const config=structuredClone(binding);
    if(typeof config.id!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(config.id)||
       registry.has(config.id)||!config.models?.length)throw Error('Invalid connection inventory');
    registry.set(config.id,config);
  }
  function inspect(role,config){
    try{return manager.profile(role,config.id);}
    catch(error){
      if(error.code!=='unknown-connection')throw error;
      return null;
    }
  }
  return Object.freeze({
    mode:manager.authorityMode,
    list(role){
      if(role!=='operator')return [];
      return [...registry.values()].map(config=>{
        const state=inspect(role,config);
        const facts=catalog&&state&&state.available!=='revoked'?
          catalog.registry.list(role,config.id,catalog.preview).models.map(entry=>({
            id:entry.id,alias:entry.alias,snapshot:entry.snapshot,lifecycle:entry.lifecycle,reason:entry.reason,
            source:entry.source,syncedAt:entry.syncedAt,stale:entry.stale,efforts:entry.efforts,
            effortSupport:entry.capabilities.effort==='supported'&&entry.efforts?.length>0,
            contract:entry.review?.reference??null,window:entry.window,
            price:entry.table&&{currency:entry.table.currency,revision:entry.table.revision,source:entry.table.source,
              reference:entry.table.reference,effectiveAt:entry.table.effectiveAt,lines:entry.table.lines}
          })):null;
        return {catalog:facts,id:config.id,transport:config.transport,version:state?.connectionVersion??0,
          health:state?.available??'unconfigured',models:state?.profile.map(fact=>({
            name:fact.model,health:fact.health,observedAt:fact.observedAt,expiresAt:fact.expiresAt,
            access:fact.access,retryAfterMs:fact.limits?.retryAfterMs??null
          }))??[]};
      });
    },
    schedule(role,intervalMs){
      if(!catalog||role!=='operator'||!Number.isSafeInteger(intervalMs)||intervalMs<1000||intervalMs>604800000)
        throw Error('Invalid catalog interval');
      let stopped=false,timer;
      const next=()=>{timer=setTimeout(tick,intervalMs);timer.unref();};
      const tick=async()=>{
        try{await this.refresh(role);}
        catch{/* Re-evaluate authorization on the next tick. Provider failures are retained by DMR. */}
        finally{if(!stopped)next();}
      };
      next();
      return ()=>{stopped=true;clearTimeout(timer);};
    },
    async refresh(role,trigger='periodic'){
      if(!catalog||role!=='operator')throw Error('Unauthorized refresh');
      for(const config of registry.values()){
        const state=inspect(role,config);
        if(state&&state.available!=='revoked')await catalog.registry.sync(role,config.id,trigger);
      }
    },
    async perform(role,{target,action,baseline}){
      const config=registry.get(target);
      if(role!=='operator'||!config)throw Error('Unknown or unauthorized connection');
      const current=inspect(role,config);
      const version=current?.connectionVersion??0;
      if(String(version)!==baseline)throw Error('Stale connection');
      if(action==='acm-register'&&!current||action==='acm-reconnect'&&current){
        const result=manager.configure(role,{...config,expectedVersion:version});
        if(catalog)await catalog.registry.sync(role,target,current?'configuration':'connection');
        return result;
      }
      if(action==='acm-revoke'&&current&&current.available!=='revoked')
        return manager.revoke(role,target,version);
      if(['acm-connect','acm-check'].includes(action)&&current&&current.available!=='revoked'){
        const result=await manager.probe(role,target,config.models[0]);
        if(catalog)await catalog.registry.sync(role,target,action==='acm-check'?'manual':'connection');
        return result;
      }
      throw Error('Action unavailable');
    }
  });
}
