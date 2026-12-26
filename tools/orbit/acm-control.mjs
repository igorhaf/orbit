// Only a trusted host provisions bindings. An operator can select a published
// connection, but cannot submit an endpoint, a secret, a model or a new scope.
export function controlConnections(manager,bindings){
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
        return {id:config.id,transport:config.transport,version:state?.connectionVersion??0,
          health:state?.available??'unconfigured',models:state?.profile.map(fact=>({
            name:fact.model,health:fact.health,observedAt:fact.observedAt,expiresAt:fact.expiresAt,
            access:fact.access,retryAfterMs:fact.limits?.retryAfterMs??null
          }))??[]};
      });
    },
    async perform(role,{target,action,baseline}){
      const config=registry.get(target);
      if(role!=='operator'||!config)throw Error('Unknown or unauthorized connection');
      const current=inspect(role,config);
      const version=current?.connectionVersion??0;
      if(String(version)!==baseline)throw Error('Stale connection');
      if(action==='acm-register'&&!current||action==='acm-reconnect'&&current)
        return manager.configure(role,{...config,expectedVersion:version});
      if(action==='acm-revoke'&&current&&current.available!=='revoked')
        return manager.revoke(role,target,version);
      if(['acm-connect','acm-check'].includes(action)&&current&&current.available!=='revoked')
        return manager.probe(role,target,config.models[0]);
      throw Error('Action unavailable');
    }
  });
}
