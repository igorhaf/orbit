// One foreground service per product. Signals carry no plan, port or approval.
// Opening the listeners and changing the selected release are separate actions.
export async function superviseTraffic(router,select,signals=process,report=event=>console.log(JSON.stringify(event))){
  const stop=Promise.withResolvers();
  let stopping=false,applying=null;
  function finish(){stopping=true;stop.resolve();}
  const emit=event=>report({event,...router.status()});
  function status(){emit('status');}
  function apply(){
    if(stopping||applying||router.status().remaining){emit('busy');return;}
    applying=Promise.resolve().then(async()=>{
      if(stopping)return;
      const {operation,next}=select();
      const result=await router.switchTo(next,operation);
      emit(result.status);
    }).catch(()=>emit('review-required')).finally(()=>{applying=null;});
  }
  const handlers={SIGHUP:apply,SIGUSR2:status,SIGTERM:finish,SIGINT:finish};
  for(const [signal,handler] of Object.entries(handlers))signals.on(signal,handler);
  try{
    emit('listening');
    await Promise.race([stop.promise,router.exited]);
    stopping=true;
    await applying;
    if(router.status().failed)throw Error('traffic-worker-unavailable');
  }finally{
    try{await router.close();}
    finally{for(const [signal,handler] of Object.entries(handlers))signals.off(signal,handler);}
  }
}
