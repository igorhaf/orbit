import {Body,Controller,Get,HttpCode,Inject,Param,Patch,Post,Query,Req} from '@nestjs/common';
import {Request} from 'express';
import {FeaturesService} from '../features';
import {CardExecutionService} from './execution.service';
import {ProjectRegistry} from './project-registry';
import {orbitContextRuntime} from '../orbit-architecture';
import {assertAiCodeDevelopmentAllowed} from './runtime-code-policy';
@Controller()
export class CardExecutionController {
  constructor(@Inject(CardExecutionService) private service:CardExecutionService,@Inject(FeaturesService) private features:FeaturesService,@Inject(ProjectRegistry) private projects:ProjectRegistry){}
  private assertAvailable(){assertAiCodeDevelopmentAllowed(orbitContextRuntime)}
  @Get('execution/catalog') catalog(@Req() r:Request,@Query('project_id') id?:string,@Query('board_id') boardId?:string,@Query('include_context') includeContext?:string){this.assertAvailable();return this.service.catalog(this.features.user(r),id,boardId,includeContext==='true')}
  @Get('cards/:id/execution/knowledge-impact') knowledgeImpact(@Req() r:Request,@Param('id') id:string,@Query('source_id') sourceId?:string){this.assertAvailable();return this.service.knowledgeImpact(id,this.features.user(r),sourceId)}
  @HttpCode(200)
  @Post('cards/:id/execution/knowledge-history') knowledgeHistory(@Req() r:Request,@Param('id') id:string,@Body() body:unknown){this.assertAvailable();return this.service.knowledgeHistory(id,this.features.user(r),body)}
  @Get('cards/:id/execution/knowledge-consistency') knowledgeConsistency(@Req() r:Request,@Param('id') id:string,@Query('run_id') runId?:string){this.assertAvailable();return this.service.knowledgeConsistency(id,this.features.user(r),runId)}
  @Post('cards/:id/execution/knowledge-consistency') reconcileKnowledge(@Req() r:Request,@Param('id') id:string,@Body() body:unknown){this.assertAvailable();return this.service.reconcileKnowledgeConsistency(id,this.features.user(r),body)}
  @Get('cards/:id/execution') details(@Req() r:Request,@Param('id') id:string){this.assertAvailable();return this.service.details(id,this.features.user(r))}
  @Patch('cards/:id/execution') save(@Req() r:Request,@Param('id') id:string,@Body() body:unknown){this.assertAvailable();return this.service.save(id,this.features.user(r),body)}
  @Post('cards/:id/runs') run(@Req() r:Request,@Param('id') id:string,@Body() body:{request_key?:string;expected_card_revision?:number;expected_development_facet_revision?:number;workspace_mode?:'isolated';model?:string}){this.assertAvailable();return this.service.enqueue(id,this.features.user(r),body)}
  @Get('execution/context/:queue/:id') context(@Req() r:Request,@Param('queue') queue:string,@Param('id') id:string){this.assertAvailable();return this.service.contextDetail(queue,id,this.features.user(r))}
  @Get('execution/discoveries/:queue/:id') discoveries(@Req() r:Request,@Param('queue') queue:string,@Param('id') id:string,@Query() filters:Record<string,string>){this.assertAvailable();return this.service.discoveryDetail(queue,id,this.features.user(r),filters)}
  @Get('execution/runs/:id') history(@Req() r:Request,@Param('id') id:string,@Query('after') after='0'){this.assertAvailable();return this.service.runDetail(id,this.features.user(r),after)}
  @Post('execution/runs/:id/cancel') cancel(@Req() r:Request,@Param('id') id:string){this.assertAvailable();return this.service.cancel(id,this.features.user(r))}
}
