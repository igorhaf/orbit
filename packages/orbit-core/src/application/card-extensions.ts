import {cardContextsPrompt} from './card-context-material';
import {checklistLines,customFieldInput,customFieldValue,extensionContextIds,extensionDate,extensionId,extensionText} from '../domain/card-extensions';
import type {CardExtensionHost,CardExtensionStore,CustomFieldInput,ExtensionPayload as Payload,ExtensionReject} from '../ports/card-extensions';

export class CardExtensionUseCases {
  constructor(private readonly store:CardExtensionStore,private readonly host:CardExtensionHost,private readonly bad:ExtensionReject){}
  async card(cardId:string,userId:string){
    const boardId=await this.host.cardBoard(extensionId(cardId,this.bad),userId);
    const row=await this.store.kind(cardId);
    if(!row||!['normal','template'].includes(row.kind))this.bad('Este tipo de cartão não possui detalhes editáveis.',409);
    return boardId;
  }
  async board(boardId:string,userId:string){await this.host.member(extensionId(boardId,this.bad),userId);}
  async checklist(checklistId:string,userId:string){
    const row=await this.store.checklist(extensionId(checklistId,this.bad));
    if(!row)return this.bad('Checklist não encontrado.',404);
    return {...row,board_id:await this.card(row.card_id,userId)};
  }
  async item(itemId:string,userId:string){
    const row=await this.store.item(extensionId(itemId,this.bad));
    if(!row)return this.bad('Item não encontrado.',404);
    return {...row,board_id:await this.card(row.card_id,userId)};
  }
  async details(cardId:string,userId:string){
    const boardId=await this.card(cardId,userId),{checklists,items,values}=await this.store.details(cardId,boardId);
    const byChecklist=new Map<string,typeof items>();
    for(const item of items){const group=byChecklist.get(item.checklist_id)||[];group.push(item);byChecklist.set(item.checklist_id,group);}
    return {checklists:checklists.map(checklist=>({...checklist,items:byChecklist.get(checklist.id)||[]})),values};
  }
  async catalog(boardId:string,userId:string){await this.board(boardId,userId);return this.store.catalog(boardId);}
  async createChecklist(cardId:string,userId:string,body:Payload){
    this.host.validate(body,'checklistCreate');
    const boardId=await this.card(cardId,userId),title=extensionText(body.title,'Título',160,this.bad);
    let source:string|null=null;
    if(body.source_id){const group=await this.checklist(String(body.source_id),userId);if(group.board_id!==boardId)this.bad('O checklist de origem deve pertencer ao mesmo quadro.');source=group.id;}
    const result=await this.store.createChecklist(cardId,title,source);
    if(result.created)await this.host.record(userId,boardId,cardId,'checklist_created',`criou o checklist ${title}`);
    return result.group;
  }
  async updateChecklist(checklistId:string,userId:string,body:Payload){
    const group=await this.checklist(checklistId,userId),title=body.title===undefined?group.title:extensionText(body.title,'Título',160,this.bad);
    return this.store.updateChecklist(group,title,body.position);
  }
  async deleteChecklist(checklistId:string,userId:string){await this.checklist(checklistId,userId);return this.bad('O checklist faz parte do cartão. Exclua apenas seus itens.',409);}
  async addItems(checklistId:string,userId:string,body:Payload){
    this.host.validate(body,'checklistItemCreate');
    const group=await this.checklist(checklistId,userId),lines=checklistLines(body.text,this.bad),created=await this.store.addItems(group,lines);
    await this.host.record(userId,group.board_id,group.card_id,'checklist_created',`adicionou ${created.length} item(ns) ao checklist`);
    return created;
  }
  async updateItem(itemId:string,userId:string,body:Payload){
    const item=await this.item(itemId,userId);
    const title=body.text===undefined?undefined:extensionText(body.text,'Item',300,this.bad);
    const completed=body.completed;
    if(completed!==undefined&&typeof completed!=='boolean')return this.bad('Status inválido.');
    const dueDate=body.due_date===undefined?undefined:extensionDate(body.due_date,this.bad);
    const target=body.checklist_id===undefined?item.checklist_id:extensionId(String(body.checklist_id),this.bad);
    if(target!==item.checklist_id){const group=await this.checklist(target,userId);if(group.card_id!==item.card_id)this.bad('O checklist deve pertencer ao mesmo cartão.');}
    const updated=await this.store.updateItem(item,{title,completed,dueDate},target,body.position);
    if(body.completed!==undefined)await this.host.record(userId,item.board_id,item.card_id,'checklist_updated',completed?'concluiu um item de checklist':'reabriu um item de checklist');
    return updated;
  }
  async deleteItem(itemId:string,userId:string){const item=await this.item(itemId,userId);await this.store.deleteItem(item);return {ok:true};}
  async contexts(cardId:string,userId:string){
    const boardId=await this.card(cardId,userId);
    const [selected,candidates,children]=await Promise.all([this.store.linkedContexts(cardId,userId,boardId),this.store.candidateContexts(cardId,boardId),this.store.childContexts(cardId,boardId)]);
    return {selected:selected.filter(context=>!context.inherited),inherited:selected.filter(context=>context.inherited),candidates,children,prompt:cardContextsPrompt(selected)};
  }
  async updateContexts(cardId:string,userId:string,body:Payload){
    this.host.validate(body,'contexts');
    const boardId=await this.card(cardId,userId),ids=extensionContextIds(body.ids,cardId,this.bad);
    await this.store.replaceContexts(cardId,boardId,ids);
    await this.host.record(userId,boardId,cardId,'card_updated','atualizou os contextos do cartão');
    return this.contexts(cardId,userId);
  }
  async convertItem(itemId:string,userId:string,body:Payload){
    this.host.validate(body,'checklistConvert');
    const item=await this.item(itemId,userId),parent=await this.store.parentList(item.card_id);
    const listId=body.list_id===undefined?parent?.list_id:extensionId(String(body.list_id),this.bad);
    if(!listId)return this.bad('Lista de destino inválida.');
    const destination=await this.store.destinationList(listId);
    if(!destination||destination.board_id!==item.board_id||destination.archived_at)this.bad('Lista de destino inválida.');
    const card=await this.store.convert(item,listId,this.host.childData);
    await this.host.record(userId,item.board_id,card.id,'card_created',`converteu o item ${card.title} em cartão`);
    return card;
  }
  async fields(boardId:string,userId:string){await this.board(boardId,userId);return this.store.fields(boardId);}
  private async assertReferenceField(boardId:string,field:CustomFieldInput){if(!await this.store.referenceFieldAllowed(boardId,field))this.bad('Este campo não existe no quadro de referência Orbita.',409);}
  async createField(boardId:string,userId:string,body:Payload){
    await this.board(boardId,userId);this.host.validate(body,'customField');const field=customFieldInput(body,undefined,this.bad);
    await this.assertReferenceField(boardId,field);return this.store.createField(boardId,field);
  }
  async updateField(boardId:string,fieldId:string,userId:string,body:Payload){
    await this.board(boardId,userId);const old=await this.store.field(boardId,extensionId(fieldId,this.bad));if(!old)return this.bad('Campo não encontrado.',404);
    this.host.validate(body,'customField');const field=customFieldInput(body,old,this.bad);
    if(field.type!==old.type)this.bad('Não é possível alterar o tipo de um campo.');
    await this.assertReferenceField(boardId,field);return this.store.updateField(boardId,fieldId,field);
  }
  async deleteField(boardId:string,fieldId:string,userId:string){
    await this.board(boardId,userId);if(!await this.store.deleteField(boardId,extensionId(fieldId,this.bad)))this.bad('Campo não encontrado.',404);
    return {ok:true};
  }
  async setValue(cardId:string,fieldId:string,userId:string,body:Payload){
    const boardId=await this.card(cardId,userId),field=await this.store.field(boardId,extensionId(fieldId,this.bad));
    if(!field)return this.bad('Campo não encontrado.',404);
    if(body.value===null||body.value===''){await this.store.deleteValue(cardId,fieldId);return {value:null};}
    return this.store.setValue(cardId,fieldId,customFieldValue(field,body.value,this.bad));
  }
}
