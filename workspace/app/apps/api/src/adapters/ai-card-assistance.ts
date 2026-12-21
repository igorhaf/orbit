import {Inject,Injectable,HttpException} from '@nestjs/common';
import {Db} from '../db';
import {FeaturesService} from '../features';
import {cardContextsPrompt,linkedCardContexts} from '../card-contexts';
import {CodexAiService} from '../plugins/ai/codex-provider';
import {PromptSessionsService} from '../plugins/ai/prompt-sessions';
import {ORBIT_AI_CARD} from '../plugins/ai-port';
import {AiCardAssistanceUseCases} from '../application/ai-card-assistance';
import {PostgresAiCardAssistanceStore} from '../infrastructure/ai-card-assistance-store';

@Injectable()
export class AiCardService extends AiCardAssistanceUseCases {
  constructor(@Inject(Db) db:Db,@Inject(FeaturesService) features:FeaturesService,@Inject(CodexAiService) codex:CodexAiService,@Inject(PromptSessionsService) prompts:PromptSessionsService){
    super(new PostgresAiCardAssistanceStore(db),{
      cardBoard:(card,user)=>features.cardBoard(card,user),
      contextPrompt:async(card,user)=>cardContextsPrompt(await linkedCardContexts(db,card,user)),
      record:(actor,board,card,kind,body)=>features.record(actor,board,card,kind,body),
      settingsForCard:(card,user)=>prompts.settingsForCard(card,user),
      globalSettings:user=>prompts.globalSettings(user),
      skillInstructionsForCard:(card,user)=>prompts.skillInstructionsForCard(card,user),
      skillInstructions:(project,user)=>prompts.skillInstructions(project,user),
    },codex,(message,status=400)=>{throw new HttpException({message},status);});
  }
}
export const aiCardProviders=[AiCardService,{provide:ORBIT_AI_CARD,useExisting:AiCardService}];
