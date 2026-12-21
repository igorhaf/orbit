import {branchName} from '../git/rules';
import {PipelineExecutionPolicyService,requiredOutputs,resolveReference,type RunMode,type RunContext,type Step,type StepResult} from '../delivery/contracts';
import {noInlineSecrets,record,uid} from '../domain/delivery-input';
import {deliveryBypassOptions,validateDeliveryDependencies,validateRunSteps} from '../domain/delivery-run-policy';
import type {DeliveryExecutionHost,DeliveryRun,DeliveryRunStore} from '../ports/delivery-run';

export class DeliveryRunUseCases {
  private readonly policy=new PipelineExecutionPolicyService();
  constructor(private readonly store:DeliveryRunStore,private readonly host:DeliveryExecutionHost){}
  private async sanitize(userId:string,value:unknown):Promise<unknown>{
    let redactor:Promise<(text:string)=>string>|undefined;
    const visit=async(item:unknown):Promise<unknown>=>{
      if(typeof item==='string'){redactor??=this.host.redactor(userId);return (await redactor)(item);}
      if(Array.isArray(item))return Promise.all(item.map(visit));
      if(item&&typeof item==='object')return Object.fromEntries(await Promise.all(Object.entries(item).map(async([key,entry])=>[key,/(?:password|secret|token|privateKey)/i.test(key)?'[REDACTED]':await visit(entry)] as const)));
      return item;
    };
    return visit(value);
  }
  private async preflight(step:Step,userId:string,projectId:string){
    this.host.validate(step);const config=step.config;
    if(step.type.startsWith('git.')){
      const repository=await this.host.repository(uid(config.repositoryId),userId,projectId);
      if(config.remoteId)await this.host.remote(uid(config.remoteId),repository.id);
      for(const branch of [config.branch,config.source,config.target])if(branch!==undefined&&!repository.branches.includes(branchName(branch)))throw new Error(`Branch fora da configuração em ${step.name}.`);
    }
    if(step.type==='promotion.execute'){
      this.host.promotion(String(config.strategy));
      const repository=await this.host.repository(uid(config.repositoryId),userId,projectId);
      await this.host.remote(uid(config.remoteId),repository.id);
      for(const branch of [config.source,config.target])if(!repository.branches.includes(branchName(branch)))throw new Error('Branch de promotion fora do repositório.');
    }
    if(step.type==='deploy.execute'){
      this.host.deployment(String(config.strategy));
      const target=await this.store.target(uid(config.deployTargetId),projectId,userId);
      if(!target||target.environment_id!==config.environmentId)throw new Error('Deploy target inválido.');
      if(target.server_id)await this.host.server(target.server_id,userId);
      if(config.strategy==='git'){
        if(!target.repository_id||!target.git_remote_id)throw new Error('Deploy Git exige repositório e remote.');
        const repository=await this.host.repository(target.repository_id,userId,projectId);
        await this.host.remote(target.git_remote_id,repository.id);
        if(!repository.branches.includes(branchName(config.branch??target.git_branch)))throw new Error('Branch de deploy fora do repositório.');
      }
    }
    if((step.type==='command.execute'||step.type==='test.run'||step.type.startsWith('git.')||step.type==='promotion.execute')&&config.executor==='ssh'){
      await this.host.server(uid(config.serverId),userId);
      if(typeof config.workingDirectory!=='string'||!config.workingDirectory.startsWith('/'))throw new Error('Executor SSH exige pasta absoluta.');
    }
  }
  async start(userId:string,pipelineId:string,input:Record<string,unknown>){
    const pipeline=await this.host.pipeline(pipelineId,userId);if(!pipeline.enabled)throw new Error('Pipeline desativado.');
    if(input.mode!==undefined&&!['normal','bypass'].includes(String(input.mode)))throw new Error('Modo inválido.');
    const mode:RunMode=input.mode==='bypass'?'bypass':'normal',options=deliveryBypassOptions(input.bypassOptions);
    if(mode==='bypass'&&pipeline.execution_policy.bypassEnabled===false)throw new Error('Bypass desativado neste pipeline.');
    noInlineSecrets(input.reason);
    this.policy.validate(mode,input.reason,options,await this.host.canBypass(userId));
    if(mode==='bypass'&&await this.host.redact(userId,String(input.reason))!==String(input.reason))throw new Error('Motivo do bypass contém segredo.');
    const steps=await this.store.steps(pipelineId);if(!steps.length)throw new Error('Pipeline sem steps.');
    for(const step of steps)await this.preflight(step,userId,pipeline.project_id);
    const contextInput=input.context===undefined?{}:record(input.context);noInlineSecrets(contextInput);
    const context:RunContext={values:contextInput,steps:{}};
    const bypassed=new Set<string>(),canBypass=await this.host.canBypass(userId);
    for(const step of steps)if(this.policy.decide(step,this.host.handler(step.type).category,mode,options,canBypass)==='bypass')bypassed.add(step.id);
    validateDeliveryDependencies(steps);requiredOutputs(steps,context,bypassed);
    const cardId=input.cardId?uid(input.cardId):null;
    if(cardId){const card=await this.store.cardProject(cardId,userId);if(!card||card.project_id!==pipeline.project_id)throw new Error('Card não pertence ao projeto.');}
    if(input.triggerType!==undefined&&String(input.triggerType)!=='manual')throw new Error('Trigger inválido.');
    const run=await this.store.create({pipeline,userId,cardId,mode,options,reason:mode==='bypass'?String(input.reason).trim():null,context,steps,bypassedSteps:[...bypassed]});
    void this.execute(run.id).catch(()=>undefined);return run;
  }
  async execute(runId:string){
    const run=await this.store.claim(runId);if(!run)return;
    try{await this.executeClaimed(run);}catch(error){
      const message=await this.host.redact(run.triggered_by,(error as Error).message);
      await this.store.failRun(run,message,true);
    }
  }
  private async executeClaimed(run:DeliveryRun){
    const rows=await this.store.runSteps(run.id);validateRunSteps(run,rows);
    const canBypass=await this.host.canBypass(run.triggered_by);let context=run.context;
    for(const row of rows){
      if(['success','bypassed','skipped'].includes(row.status))continue;
      const step=row.step_snapshot,handler=this.host.handler(step.type);
      try{
        if(this.policy.decide(step,handler.category,run.mode,run.bypass_options,canBypass)==='bypass'){await this.store.bypassStep(run,step);continue;}
        for(const requirement of step.requires)if(resolveReference(context,requirement)===undefined)throw new Error(`Output obrigatório ausente: ${requirement}`);
        await this.store.beginStep(run,step);
        let output:StepResult,attempt=0;
        while(true){
          attempt++;
          try{output=await handler.run(step.config,{userId:run.triggered_by,projectId:run.project_id,cardId:run.card_id,runId:run.id,context,timeoutMs:step.timeout_ms});break;}
          catch(error){
            if(step.failure_policy==='retry'&&attempt<step.max_attempts){
              await this.store.nextAttempt(run.id,step.id,attempt+1);
              if(step.retry_delay_ms)await new Promise(resolve=>setTimeout(resolve,step.retry_delay_ms));continue;
            }
            throw error;
          }
        }
        if(output.status==='waiting'){await this.store.requestApproval(run,step);return;}
        const safe=await this.sanitize(run.triggered_by,output) as StepResult;
        context={values:context.values,steps:{...context.steps,[step.id]:safe.outputs||{}}};
        await this.store.completeStep(run,step,safe,context,attempt);
      }catch(error){
        const message=await this.host.redact(run.triggered_by,(error as Error).message);
        await this.store.failStep(run,step,message);
        if(step.failure_policy==='continue')continue;
        await this.store.failRun(run,message,false);return;
      }
    }
    await this.store.completeRun(run);
  }
  async decision(userId:string,runId:string,approve:boolean,comment:unknown){
    await this.store.decide(userId,uid(runId),approve,async step=>{
      const allowed=step.config.allowedUserIds;
      if(Array.isArray(allowed)&&allowed.length&&!allowed.includes(userId))throw new Error('Usuário não autorizado a aprovar.');
      return typeof comment==='string'?this.host.redact(userId,comment.slice(0,1000)):null;
    });
    if(approve)void this.execute(runId).catch(()=>undefined);
    return {status:approve?'queued':'rejected'};
  }
  async detail(userId:string,runId:string){const run=await this.store.detail(userId,uid(runId));if(!run)throw new Error('Execução não autorizada.');return run;}
  async list(userId:string,projectId:string){await this.host.project(projectId,userId);return this.store.list(userId,projectId);}
  async cancel(userId:string,runId:string){if(!await this.store.cancel(userId,uid(runId)))throw new Error('Execução não pode ser cancelada neste estado.');return {status:'cancelled'};}
  async recoverQueued(){for(const run of await this.store.queued())void this.execute(run.id).catch(()=>undefined);}
}
