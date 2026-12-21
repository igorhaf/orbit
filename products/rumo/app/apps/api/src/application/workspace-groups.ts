import {isWorkspaceMemberRole,isWorkspaceResourceType,workspaceResourceTypes} from '../domain/workspace-groups';
import type {WorkspaceGroupAuthority,WorkspaceGroupInput,WorkspaceGroupStore} from '../ports/workspace-groups';

export class WorkspaceGroupUseCases {
  constructor(private readonly store:WorkspaceGroupStore,private readonly access:WorkspaceGroupAuthority,private readonly input:WorkspaceGroupInput){}

  async list(user:string){
    await this.access.require(user,'workspaces.read');
    return this.store.list(user,await this.access.isRootForAuthorization(user));
  }
  async detail(user:string,workspace:string){
    this.input.id(workspace);
    await this.shared(user,workspace);
    const row=await this.store.read(workspace);
    if(!row)return this.input.reject('Grupo não encontrado.',404);
    return {...row,can_manage:await this.canManage(user,workspace),can_write:await this.access.has(user,'boards.write'),members:await this.store.members(workspace),boards:await this.access.has(user,'boards.read')?await this.store.boards(workspace):[]};
  }
  async visibleResources(user:string,type:string){
    if(!this.access.resourceAvailable(type))return [];
    return this.store.visibleResources(user,type);
  }
  async resourceAccess(user:string,type:string,key:string,write:boolean){
    if(!this.access.resourceAvailable(type))return false;
    return this.store.resourceAccess(user,type,key,write);
  }
  async resourceOptions(user:string,workspace:string){
    await this.shared(user,workspace,true);
    const root=await this.access.isRootForAuthorization(user),options=[];
    for(const type of workspaceResourceTypes){
      if(!this.access.resourceAvailable(type)||!await this.access.has(user,type+'.read'))continue;
      for(const row of await this.store.resourceOptions(user,type,root))options.push({...row,type});
    }
    return options;
  }
  async sharedList(user:string,workspace:string){
    await this.shared(user,workspace);
    const result=[];
    for(const row of await this.store.sharedResources(workspace)){
      if(!this.access.resourceAvailable(row.resource_type)||!await this.access.has(user,row.resource_type+'.read'))continue;
      const item=await this.store.resourceTitle(row.resource_type,row.resource_id);
      if(item)result.push({...row,title:item.title});
    }
    return result;
  }
  async shareResource(user:string,workspace:string,body:Record<string,unknown>){
    await this.shared(user,workspace,true);
    const type=this.input.text(body.type,20),key=this.input.id(body.resource_id);
    if(!this.access.resourceAvailable(type))return this.input.reject('Este tipo de recurso não está disponível nesta instância.',409);
    if(!isWorkspaceResourceType(type)||typeof body.can_edit!=='boolean')return this.input.reject('Compartilhamento inválido.',400);
    const row=await this.store.resourceOwner(type,key);
    if(!row||(!await this.access.isRootForAuthorization(user)&&row.owner_id!==user))return this.input.reject('Somente o proprietário ou ROOT pode compartilhar o recurso.',403);
    await this.store.shareResource(workspace,type,key,body.can_edit);
    await this.access.audit(user,'workspace.resource.shared',`${workspace}:${type}:${key}`);
    return {ok:true};
  }
  async unshare(user:string,workspace:string,type:string,key:string){
    await this.shared(user,workspace,true);
    await this.store.unshareResource(workspace,type,this.input.id(key));
    await this.access.audit(user,'workspace.resource.unshared',`${workspace}:${key}`);
    return {ok:true};
  }
  async create(user:string,body:Record<string,unknown>){
    await this.access.require(user,'workspaces.write');
    const row=await this.store.create(user,this.input.text(body.name));
    await this.access.audit(user,'workspace.created',row.id);
    return row;
  }
  async update(user:string,workspace:string,body:Record<string,unknown>){
    this.input.id(workspace);
    await this.shared(user,workspace,true);
    if(body.archived!==undefined&&typeof body.archived!=='boolean')return this.input.reject('Estado inválido.',400);
    const row=await this.store.update(workspace,body.name===undefined?null:this.input.text(body.name),body.archived??null);
    if(body.archived===true)for(const member of await this.store.nonRootMembers(workspace))this.access.revoke(member);
    await this.access.audit(user,'workspace.updated',workspace);
    return row;
  }
  async options(user:string){
    if(!await this.access.isRootForAuthorization(user)&&!await this.access.has(user,'access.manage'))return this.input.reject('Somente administradores podem consultar o diretório global.',403);
    return {users:await this.store.activeUsers(),roles:await this.access.roles()};
  }
  async canManage(user:string,workspace:string){
    if(await this.access.isRootForAuthorization(user))return true;
    if(!await this.access.has(user,'workspaces.manage'))return false;
    return this.store.hasManager(workspace,user);
  }
  async shared(user:string,workspace:string,manage=false){
    if(manage){
      if(!await this.canManage(user,workspace))return this.input.reject('Compartilhamento não autorizado.',403);
      return;
    }
    await this.access.require(user,'workspaces.read');
    if(!await this.access.isRootForAuthorization(user)&&!await this.store.hasMember(workspace,user))return this.input.reject('Grupo não compartilhado com este usuário.',403);
  }
  async member(user:string,workspace:string,target:string,role:unknown){
    this.input.id(workspace);this.input.id(target);
    await this.shared(user,workspace,true);
    const owner=await this.store.owner(workspace);
    if(!owner)return this.input.reject('Grupo inexistente.',404);
    if(owner.owner_id===target)return this.input.reject('O proprietário mantém a administração do compartilhamento.',403);
    await this.access.account(target);
    if(!isWorkspaceMemberRole(role))return this.input.reject('Tipo de compartilhamento inválido.',400);
    if(role===null)await this.store.removeMember(workspace,target);
    else await this.store.setMember(workspace,target,role==='workspace_admin');
    this.access.revoke(target);
    await this.access.audit(user,role===null?'workspace.member.removed':'workspace.member.updated',`${workspace}:${target}`);
    return {ok:true};
  }
  async attach(user:string,workspace:string,board:string){
    this.input.id(workspace);this.input.id(board);
    await this.shared(user,workspace,true);
    const source=await this.store.boardLocation(board);
    if(!source)return this.input.reject('Quadro inexistente.',404);
    if(!await this.access.isRootForAuthorization(user)&&source.owner_id!==user)return this.input.reject('Somente ROOT ou o proprietário pode mover o quadro.',403);
    if(source.workspace_id)await this.shared(user,source.workspace_id,true);
    if(!await this.store.moveBoard(board,workspace,source))return this.input.reject('O grupo ou proprietário do quadro mudou. Atualize e tente novamente.',409);
    for(const member of await this.store.nonRootMembers(source.workspace_id))this.access.revoke(member);
    await this.access.audit(user,'workspace.board.moved',board);
    return {ok:true};
  }
}
