import {HttpException,Inject,Injectable,OnModuleInit} from '@nestjs/common';
import {Db} from '../db';
import {AccessService,id,text} from '../access/access';
import {WorkspaceGroupUseCases} from '../application/workspace-groups';
import {PostgresWorkspaceGroupStore} from '../infrastructure/workspace-group-store';

@Injectable()
export class WorkspacesService extends WorkspaceGroupUseCases implements OnModuleInit {
  private readonly workspaceStore:PostgresWorkspaceGroupStore;
  constructor(@Inject(Db) db:Db,@Inject(AccessService) private readonly accessHost:AccessService){
    const store=new PostgresWorkspaceGroupStore(db);
    super(store,accessHost,{id,text,reject:(message,status)=>{throw new HttpException(message,status);}});
    this.workspaceStore=store;
  }
  onModuleInit(){
    this.accessHost.registerMembership('workspace',(user,scope)=>this.workspaceStore.hasMember(scope,user),'native-editorial-scope');
    this.accessHost.registerResources({list:(user,type)=>this.visibleResources(user,type),authorize:(user,type,key,write)=>this.resourceAccess(user,type,key,write)},'native-editorial-scope');
    this.accessHost.registerPermissions(['workspaces.read','workspaces.write','workspaces.manage'],'workspaces');
    this.accessHost.registerRoutes('/workspaces');
    this.accessHost.registerScope('workspace',scope=>this.workspaceStore.activeScope(scope),'native-editorial-scope');
  }
}
