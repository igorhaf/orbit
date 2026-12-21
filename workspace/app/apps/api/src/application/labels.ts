import {assertLabelCard,changedLabel,labelUuid,newLabel,validateExclusiveLabel,type LabelPayload,type ExclusiveLabel} from '../domain/label-policy';
import type {ExclusiveLabelWriter,LabelAuthority,LabelStore} from '../ports/labels';

export class LabelsUseCases implements ExclusiveLabelWriter {
  constructor(private store:LabelStore,private authority:LabelAuthority){}
  private async member(boardId:string,userId:string){
    labelUuid(boardId,this.authority.reject);
    const row=await this.store.board(boardId,userId);
    if(!row)return this.authority.reject('Quadro não encontrado.',404);
    if(row.closed_at)this.authority.reject('Este quadro está fechado. Reabra-o para editar.',409);
    return row;
  }
  async create(boardId:string,userId:string,body:LabelPayload){
    await this.member(boardId,userId);
    const {name,color}=newLabel(body,this.authority.reject);
    return this.store.create(boardId,name,color);
  }
  async update(boardId:string,labelId:string,userId:string,body:LabelPayload){
    await this.member(boardId,userId);labelUuid(labelId,this.authority.reject);
    const {name,color}=changedLabel(body,this.authority.reject);
    const label=await this.store.update(boardId,labelId,name,color);
    if(!label)return this.authority.reject('Etiqueta não encontrada.',404);
    return label;
  }
  async delete(boardId:string,labelId:string,userId:string){
    await this.member(boardId,userId);labelUuid(labelId,this.authority.reject);
    if(!await this.store.delete(boardId,labelId))return this.authority.reject('Etiqueta não encontrada.',404);
    return {ok:true};
  }
  async toggle(cardId:string,labelId:string,userId:string){
    labelUuid(cardId,this.authority.reject);labelUuid(labelId,this.authority.reject);
    return this.store.toggleTransaction(async tx=>{
      const card=await tx.lockCard(cardId,userId);
      if(!card)return this.authority.reject('Cartão não encontrado.',404);
      assertLabelCard(card,this.authority.reject);
      if(!await tx.labelExists(labelId,card.board_id))return this.authority.reject('Etiqueta não encontrada.',404);
      const selected=!await tx.selected(cardId,labelId);
      await tx.setSelected(cardId,labelId,selected);
      return {selected};
    });
  }
  async setExclusiveLabel(boardId:string,cardId:string,userId:string,selected:ExclusiveLabel,names:string[]){
    validateExclusiveLabel(selected,names,this.authority.reject);
    if(!await this.authority.canWrite(boardId,userId))return this.authority.reject('Você não pode alterar este quadro.',403);
    return this.store.exclusiveLabelTransaction(async tx=>{
      if(!await tx.lockCard(cardId,boardId))return this.authority.reject('Cartão fora do quadro selecionado.',404);
      await tx.clearLabels(cardId,boardId,names);
      const labelId=await tx.findOrCreateLabel(boardId,selected.name,selected.color);
      await tx.attach(cardId,labelId);
      return {name:selected.name,color:selected.color};
    });
  }
}
