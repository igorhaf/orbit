import {HttpException,Injectable,Inject} from '@nestjs/common';
import {randomBytes} from 'node:crypto';
import {resolveTxt} from 'node:dns/promises';
import {Db} from '../db';
import {id} from '../access/access';
import {WorkspacesService} from '../workspaces/workspaces.plugin';
import {WorkspaceBrandingUseCases} from '../application/workspace-branding';
import {PostgresWorkspaceBrandingStore} from '../infrastructure/workspace-branding-store';

@Injectable()
export class WorkspaceBrandingService extends WorkspaceBrandingUseCases {
  constructor(@Inject(Db) db:Db,@Inject(WorkspacesService) workspaces:WorkspacesService){
    super(new PostgresWorkspaceBrandingStore(db),{
      async authorize(actor,workspaceId){id(workspaceId);await workspaces.shared(actor,workspaceId,true);},
      token:()=>randomBytes(24).toString('hex'),
      lookup:resolveTxt,
      isHttpError:error=>error instanceof HttpException,
    },(message,status)=>{throw new HttpException(message,status);});
  }
}
