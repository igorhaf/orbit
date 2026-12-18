import {HttpException,Inject,Injectable,type OnModuleDestroy,type OnModuleInit} from '@nestjs/common';
import {PluginRegistry} from '../execution/registries';
import {OperationalAgentEvents} from './prompts/operational-agent-events';
import {OperationalAgentService} from './prompts/operational-agents';
import {RumoAssistantService} from './rumo-assistant';

/** Bounded outbox reader. Delivery leases are recoverable, while a provider
 * invocation can never be duplicated for the same domain-event request key. */
@Injectable()
export class RumoOperationalEvents implements OnModuleInit,OnModuleDestroy {
  private timer:ReturnType<typeof setInterval>|undefined;
  private running=false;
  private stopping=false;
  constructor(@Inject(OperationalAgentEvents) private readonly events:OperationalAgentEvents,@Inject(OperationalAgentService) private readonly agents:OperationalAgentService,@Inject(RumoAssistantService) private readonly assistant:RumoAssistantService,@Inject(PluginRegistry) private readonly plugins:PluginRegistry){}
  onModuleInit(){this.timer=setInterval(()=>void this.dispatch().catch(()=>undefined),10000);this.timer.unref();void this.dispatch().catch(()=>undefined);}
  onModuleDestroy(){this.stopping=true;if(this.timer)clearInterval(this.timer);}
  async dispatch(){
    if(this.running||this.stopping||!this.plugins.isEnabled('rumo-assistant')||!this.plugins.isEnabled('prompts')||!this.plugins.isEnabled('ai'))return;
    this.running=true;
    try{
      const job=await this.events.claim('rumo-assistant');if(!job)return;
      await this.agents.recoverInterrupted();
      const previous=await this.events.associatedRun(job);
      if(previous?.status==='success'){await this.events.finish(job,'success',previous.id,null);return;}
      if(previous?.status==='error'){await this.events.finish(job,'error',previous.id,'agent_run_failed');return;}
      if(previous?.status==='running')return; // Recheck after the delivery lease expires; never start the same provider request twice.
      let lost=false,renewal:Promise<void>|undefined;
      const renew=()=>{if(lost)return Promise.resolve();return renewal??=(async()=>{try{if(!await this.events.renew(job))lost=true;}catch{lost=true;}finally{renewal=undefined;}})();};
      const guard=async()=>{await renew();if(lost||this.stopping)throw new HttpException('A entrega do evento perdeu a autorização de continuidade.',409);};
      const heartbeat=setInterval(()=>void renew(),15000);heartbeat.unref();
      try{
        const result=await this.assistant.runDomainEvent(job,guard);
        await this.events.finish(job,'success',result.runId,null);
      }catch(error){
        const run=await this.events.associatedRun(job);
        if(run?.status==='success')await this.events.finish(job,'success',run.id,null);
        else if(!lost){const cancelled=!run&&error instanceof HttpException&&[403,404].includes(error.getStatus());await this.events.finish(job,cancelled?'cancelled':'error',run?.id??null,cancelled?'authorization_revoked':'agent_run_failed');}
      }finally{clearInterval(heartbeat);}
    }finally{this.running=false;}
  }
}
