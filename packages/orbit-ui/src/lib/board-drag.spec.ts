import test from 'node:test';
import assert from 'node:assert/strict';
import {boardDragAccessibility, createFavoriteBoardDragAccessibility} from './board-drag';
import {inboxCardIds} from './inbox';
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
test('board drag announces cards and lists in Portuguese',()=>{
 const card={id:'card:1',data:{current:{type:'card',card:{title:'Revisar agenda'}}}};
 const list={id:'list:1',data:{current:{type:'list',list:{title:'Em andamento'}}}};
 assert.match(boardDragAccessibility.screenReaderInstructions.draggable,/Escape/);
 assert.equal(boardDragAccessibility.announcements.onDragStart({active:card}),'Movendo cartão Revisar agenda. Use as setas para escolher a posição.');
 assert.equal(boardDragAccessibility.announcements.onDragOver({active:card,over:list}),'cartão Revisar agenda sobre lista Em andamento.');
 assert.equal(boardDragAccessibility.announcements.onDragEnd({active:card,over:card}),'cartão Revisar agenda não foi movido.');
 assert.equal(boardDragAccessibility.announcements.onDragCancel({active:card}),'Movimentação de cartão Revisar agenda cancelada.');
});
