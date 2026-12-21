import {HttpException} from '@nestjs/common';
import type {ExclusiveLabelWriter} from '../ports/labels';
import {workspaceReconciliationLabel,type LabelReconciliationState} from '../domain/workspace-reconciliation-label-policy';

export function setCodexReconciliationState(labels:ExclusiveLabelWriter,boardId:string,cardId:string,userId:string,state:LabelReconciliationState){
  const {selected,names}=workspaceReconciliationLabel(state,message=>{throw new HttpException({message},400)});
  return labels.setExclusiveLabel(boardId,cardId,userId,selected,names);
}
