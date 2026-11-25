import test from 'node:test';
import assert from 'node:assert/strict';
import {boardCollisionDetection, boardDragAccessibility, createFavoriteBoardDragAccessibility} from './board-drag';
import {inboxCardIds} from './inbox';
import type {CollisionDetection} from '@dnd-kit/core';
const rect=(left:number,top:number,width:number,height:number)=>({left,top,width,height,right:left+width,bottom:top+height});
function detect(view:string,x:number,y:number){
 const args={active:{id:'card:task',data:{current:{type:'card',view}}},collisionRect:rect(x,y,50,50),pointerCoordinates:{x,y},droppableRects:new Map([['inbox:tab',rect(0,0,200,60)],['list:list',rect(250,0,300,500)]]),droppableContainers:[{id:'inbox:tab',data:{current:{type:'inbox'}}},{id:'list:list',data:{current:{type:'list'}}}]} as unknown as Parameters<CollisionDetection>[0];
 return boardCollisionDetection(args).map(result=>result.id);
}
for(const view of ['structured','board'])test(`${view} dragging prioritizes Inbox and does not catch drops outside it`,()=>{
 assert.deepEqual(detect(view,40,25),['inbox:tab']);assert.deepEqual(detect(view,300,100),['list:list']);
});
test('Inbox assignment resolves mirrors to their source and removes duplicate selections',()=>{
 assert.deepEqual(inboxCardIds([{id:'a'},{id:'b',kind:'mirror',source_card_id:'a'},{id:'c'}]),['a','c']);
});
test('favorite board drag announces Portuguese keyboard instructions and truthful outcomes',()=>{
 const accessibility=createFavoriteBoardDragAccessibility(id=>({first:'Planejamento',second:'Entrega'}[id]||''));
 assert.match(accessibility.screenReaderInstructions.draggable,/Espaço/);
 assert.equal(accessibility.announcements.onDragStart({active:{id:'first'}}),'Movendo quadro Planejamento. Use as setas para escolher a posição.');
 assert.equal(accessibility.announcements.onDragOver({active:{id:'first'},over:{id:'second'}}),'quadro Planejamento sobre quadro Entrega.');
 assert.equal(accessibility.announcements.onDragEnd({active:{id:'first'},over:{id:'first'}}),'quadro Planejamento permaneceu na posição anterior.');
 assert.equal(accessibility.announcements.onDragEnd({active:{id:'first'},over:{id:'second'}}),'quadro Planejamento solto. Salvando a ordem dos favoritos.');
 assert.equal(accessibility.announcements.onDragCancel({active:{id:'first'}}),'Reordenação de quadro Planejamento cancelada.');
});
test('board drag announces cards, lists, Inbox and collection targets in Portuguese',()=>{
 const card={id:'card:1',data:{current:{type:'card',card:{title:'Revisar agenda'}}}};
 const list={id:'list:1',data:{current:{type:'list',list:{title:'Em andamento'}}}};
 const inbox={id:'inbox:tab',data:{current:{type:'inbox'}}};
 const collection={id:'collection:1',data:{current:{type:'collection'}}};
 assert.match(boardDragAccessibility.screenReaderInstructions.draggable,/Escape/);
 assert.equal(boardDragAccessibility.announcements.onDragStart({active:card}),'Movendo cartão Revisar agenda. Use as setas para escolher a posição.');
 assert.equal(boardDragAccessibility.announcements.onDragOver({active:card,over:list}),'cartão Revisar agenda sobre lista Em andamento.');
 assert.equal(boardDragAccessibility.announcements.onDragEnd({active:card,over:inbox}),'cartão Revisar agenda solto sobre Inbox. A alteração está sendo salva.');
 assert.equal(boardDragAccessibility.announcements.onDragOver({active:card,over:collection}),'cartão Revisar agenda sobre coleção selecionada.');
 assert.equal(boardDragAccessibility.announcements.onDragEnd({active:card,over:card}),'cartão Revisar agenda não foi movido.');
 assert.equal(boardDragAccessibility.announcements.onDragCancel({active:card}),'Movimentação de cartão Revisar agenda cancelada.');
});
