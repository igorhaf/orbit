import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildCardPrompt,cardChecklistPrompt,cardConversationPrompt,cardSummaryInstruction,cardImagesPrompt} from './card-prompt-material';

test('checklists, comments, images and summary preserve their established prompt format',()=>{
  const checklist=cardChecklistPrompt([{checklist_title:'Etapas',item_text:'Primeira',completed:false},{checklist_title:'Etapas',item_text:'Segunda',completed:true},{checklist_title:'Vazia',item_text:null,completed:null}]);
  assert.match(checklist,/Etapas\n- \[ \] Primeira\n- \[x\] Segunda\n\nVazia\n- \(sem itens\)/);
  assert.equal(cardChecklistPrompt([]),'');
  assert.equal(cardConversationPrompt([{author_name:'Ana',body:'Mensagem'}],false),'');
  assert.match(cardConversationPrompt([{author_name:'Ana',body:'Mensagem'}],true),/Ana:\nMensagem/);
  assert.match(cardImagesPrompt(2),/2 arquivo\(s\)/);assert.equal(cardImagesPrompt(0),'');
  const instruction=cardSummaryInstruction(10,'[[ORBIT_COMPONENTS]]\n[]\n');
  assert.match(instruction,/\[\[ORBIT_COMPONENTS\]\]\n\[\]\n\[\[\/ORBIT_SUMMARY\]\]/);
  assert.match(instruction,/até 10 linhas físicas/);assert.match(cardSummaryInstruction(null),/sem limite de linhas/);
});

test('continuing comment runs omit repeated history while initial runs retain it',()=>{
  const material={continuing:false,commentReply:true,card:{title:'Demanda',description:'Descrição'},executionGuidance:'Guia',delegationGuidance:'',developmentGuidance:'',skillsPrompt:'',imagePrompt:'',contextsPrompt:'',checklistPrompt:'',conversationPrompt:'HISTÓRICO',additional:'NOVO',initialCommentIsAlreadyInHistory:false,summaryInstruction:'RESUMO',modeGuidance:'MODO'};
  const initial=buildCardPrompt(material);assert.match(initial,/HISTÓRICO/);assert.match(initial,/COMENTÁRIO INICIAL:\nNOVO/);assert.ok(initial.endsWith('RESUMOMODO'));
  const resumed=buildCardPrompt({...material,continuing:true});assert.doesNotMatch(resumed,/HISTÓRICO/);assert.match(resumed,/NOVA MENSAGEM DO COMENTÁRIO:\nNOVO/);assert.ok(resumed.endsWith('RESUMOMODO'));
});
