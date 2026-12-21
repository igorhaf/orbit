import {Inject,Injectable} from '@nestjs/common';
import {Db} from '../db';
import {StepHandlerRegistry} from '../delivery/contracts';
import {DeliveryCredentialService,SshCommandExecutor} from '../delivery/executors';
import {DeliveryGitService} from '../delivery/git-service';
import {DeliveryManagement} from '../delivery/management';
import {DeploymentStrategyRegistry,PromotionStrategyRegistry} from '../delivery/handlers';
import {DeliveryRunUseCases} from '../application/delivery-run';
import {PostgresDeliveryRunStore} from '../infrastructure/delivery-run-store';

@Injectable()
export class DeliveryRunner extends DeliveryRunUseCases {
  constructor(@Inject(Db) db:Db,@Inject(DeliveryManagement) management:DeliveryManagement,@Inject(StepHandlerRegistry) handlers:StepHandlerRegistry,@Inject(DeploymentStrategyRegistry) deployments:DeploymentStrategyRegistry,@Inject(PromotionStrategyRegistry) promotions:PromotionStrategyRegistry,@Inject(DeliveryGitService) git:DeliveryGitService,@Inject(SshCommandExecutor) ssh:SshCommandExecutor,@Inject(DeliveryCredentialService) credentials:DeliveryCredentialService){
    super(new PostgresDeliveryRunStore(db),{
      pipeline:(id,user)=>management.pipeline(id,user),project:(id,user)=>management.project(id,user),canBypass:user=>management.canBypass(user),
      validate:step=>handlers.validate(step),handler:type=>handlers.get(type),deployment:id=>deployments.get(id),promotion:id=>promotions.get(id),
      repository:(id,user,project)=>git.repository(id,user,project),remote:(id,repository)=>git.remote(id,repository),server:(id,user)=>ssh.server(id,user),
      redact:(user,value)=>credentials.redact(user,value),redactor:user=>credentials.redactor(user),
    });
  }
}
