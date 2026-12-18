/** Shared card prompt composition. Host-specific impact fields, permissions and run state remain with the caller. */
export type PromptChecklistRow={checklist_title:string;item_text:string|null;completed:boolean|null};
export type PromptConversationRow={author_name:string;body:string};

export function cardChecklistPrompt(checklistRows:readonly PromptChecklistRow[]):string{
    const checklistGroups=new Map<string,string[]>();
    for(const row of checklistRows){
      const items=checklistGroups.get(row.checklist_title)||[];
      if(row.item_text)items.push(`- [${row.completed?'x':' '}] ${row.item_text}`);
      checklistGroups.set(row.checklist_title,items);
    }
    return checklistGroups.size
      ? `\n\nCHECKLISTS DO CARTÃO (itens [ ] pendentes; itens [x] já concluídos):\n${[...checklistGroups].map(([title,items])=>`${title}${items.length?`\n${items.join('\n')}`:'\n- (sem itens)'}`).join('\n\n')}\n\nEXECUÇÃO OBRIGATÓRIA DO CHECKLIST:\n- Execute todos os itens [ ] em ordem, um por vez; itens [x] servem apenas como contexto e não devem ser refeitos.\n- Ao concluir cada item, valide o resultado com as verificações adequadas e marque o item correspondente do checklist do cartão como concluído.\n- Se uma verificação falhar, investigue a causa, corrija e repita a verificação. Só marque como concluído quando passar.\n- Se não conseguir corrigir uma falha, registre o item como não corrigido, incluindo o motivo, sem marcá-lo como concluído; depois continue com o próximo item pendente. Não pare por causa de uma falha isolada.\n- Ao final, revise todos os itens: confirme quais foram marcados como concluídos e informe quais permaneceram não corrigidos. Não declare concluído um item que não tenha sido executado e validado.`
      : '';
}

export function cardConversationPrompt(conversationRows:readonly PromptConversationRow[],commentReply:boolean):string{
    return commentReply
      ? `\n\nCONVERSA COMPLETA DE COMENTÁRIOS DESTE CARTÃO (em ordem cronológica; use todas as mensagens como contexto):\n${conversationRows.map(row=>`${row.author_name}:\n${row.body}`).join('\n\n')||'(sem comentários anteriores)'}\n\nConsidere o histórico inteiro, mesmo quando partes dele se repetirem.`
      : '';
}

export const cardExecutionGuidance='Use o histórico anterior como referência e confira o estado atual dos arquivos e das verificações; não presuma que uma execução anterior concluiu ou validou o trabalho. Implemente somente a solicitação atual e os itens pendentes da checklist deste cartão. Não execute checklists dos cartões de contexto nem repita trabalho já comprovado. Implemente a solicitação nesta execução. Você pode editar arquivos, executar builds e verificações adequadas e respeitar as regras de ciclo de vida do projeto: só reinicie serviços quando o usuário solicitar explicitamente. Se alguma coisa bugar durante a execução, identifique a causa, corrija o problema e retome a solicitação até concluir ou registrar claramente o bloqueio. Não encerre com a execução pendente nem publique alterações sem pedido explícito do usuário. TRABALHO LONGO E RETOMADA: divida solicitações grandes em etapas pequenas, independentes e verificáveis; conclua e registre cada etapa no artefato persistente apropriado antes de iniciar a próxima. Não concentre muitas demandas, verificações ou alterações em um único bloco longo. Antes de repetir uma etapa após interrupção, confira arquivos, histórico e verificações para reaproveitar o progresso válido e evitar efeitos duplicados. Envie progresso curto em cada marco e, se o limite da execução se aproximar, deixe um checkpoint explícito com o que foi concluído, o próximo passo e os riscos, para a próxima execução continuar dali. ECONOMIA DE DADOS: use o histórico e a descrição como contexto sem repeti-los na resposta; envie mensagens de progresso curtas; não copie arquivos completos, diffs ou saídas de terminal para a resposta. Em comandos de validação longos, grave a saída em arquivo temporário, mostre apenas sucesso/falha e, se falhar, apresente somente as linhas relevantes do erro. Seja breve, salvo quando o usuário pedir detalhes.';

export function cardImagesPrompt(imageCount:number):string{
    return imageCount?`\n\nIMAGENS ANEXADAS AO CARTÃO: ${imageCount} arquivo(s) de imagem foram anexados ao cartão e estão disponíveis visualmente nesta solicitação. Analise seu conteúdo junto com o texto e identifique os elementos visuais solicitados.`:'';
}

export function cardSummaryInstruction(summaryLineLimit:number|null,impactClassificationFields=''):string{
  const summaryStart='[[ORBIT_SUMMARY]]',summaryEnd='[[/ORBIT_SUMMARY]]';
  return `\n\nFORMATO FINAL OBRIGATÓRIO:\nDepois da implementação, responda em português com no máximo 5 tópicos curtos, sem repetir o prompt, o histórico, arquivos inteiros ou logs. Em seguida, encerre com um resumo objetivo e didático${summaryLineLimit===null?'':' em até 10 linhas físicas (use menos quando bastar)'}, exatamente neste bloco:\n${summaryStart}\n${summaryLineLimit===null?'[resumo objetivo e didático, sem limite de linhas]':'[resumo em até 10 linhas]'}\n[[ORBIT_COMMIT_TYPE]]\n[um tipo Conventional Commit em minúsculas, como feat, fix, chore, docs, refactor, test ou outro tipo apropriado]\n[[ORBIT_COMMIT_SUMMARY]]\n[descrição simples e objetiva do que foi feito, em uma única linha, sem prefixo de tipo]\n${impactClassificationFields}${summaryEnd}\nNão escreva nada depois do marcador final. Relate o que foi feito e o resultado das verificações; não invente resultados.`;
}

export function cardDelegationGuidance(multipleAgents:boolean):string{
    return multipleAgents?'\n\nDELEGAÇÃO PARA MÚLTIPLOS AGENTES: a execução iniciou com suporte nativo do Codex a subagentes. Primeiro avalie se há frentes independentes cuja divisão deve reduzir tanto o tempo total quanto o uso total de tokens, incluindo coordenação e integração. Se não houver essa vantagem clara, execute em sequência sem criar subagentes. Se delegar, use a menor quantidade necessária, atribua escopos de arquivos sem sobreposição e critérios claros, mantenha este agente como integrador, revise todo resultado e preserve integralmente o escopo de escrita e as verificações obrigatórias do projeto. A delegação nunca amplia permissões nem escopo.':'';
}

export type CardPromptMaterial={
  continuing:boolean;commentReply:boolean;card:{title:string;description:string};
  executionGuidance:string;delegationGuidance:string;developmentGuidance:string;skillsPrompt:string;imagePrompt:string;
  contextsPrompt:string;checklistPrompt:string;conversationPrompt:string;additional:string;initialCommentIsAlreadyInHistory:boolean;summaryInstruction:string;modeGuidance:string;
};

export function buildCardPrompt(input:CardPromptMaterial):string{
  const {continuing,commentReply,card,executionGuidance,delegationGuidance,developmentGuidance,skillsPrompt,imagePrompt,contextsPrompt,checklistPrompt,conversationPrompt,additional,initialCommentIsAlreadyInHistory,summaryInstruction,modeGuidance}=input;
    return (continuing
      ? `${executionGuidance}${delegationGuidance}${developmentGuidance}\n\nContinue a conversa deste cartão. A descrição atual é a fonte de requisitos; só altere o projeto quando a mensagem pedir. ${commentReply?'A conversa completa já está nesta sessão; use-a como contexto e processe somente o comentário novo abaixo. ':''}Esta orientação substitui instruções anteriores da sessão que impeçam a implementação ou a validação local.\n\nCARTÃO: ${card.title}${skillsPrompt}\n\nDESCRIÇÃO ATUAL:\n${card.description||card.title}${imagePrompt}${contextsPrompt}${checklistPrompt}${commentReply?'':conversationPrompt}\n\n${commentReply?'NOVA MENSAGEM DO COMENTÁRIO':'NOVA INSTRUÇÃO'}:\n${additional||'Continue a implementação e informe o próximo resultado.'}${summaryInstruction}`
      : `${executionGuidance}${delegationGuidance}${developmentGuidance}\n\nVocê está iniciando a sessão de prompt da Orbita no projeto selecionado. Trabalhe somente dentro do diretório atual.\n\nCARTÃO: ${card.title}${skillsPrompt}\n\nINSTRUÇÃO PRINCIPAL:\n${card.description||card.title}${imagePrompt}${contextsPrompt}${checklistPrompt}${conversationPrompt}${additional&&!initialCommentIsAlreadyInHistory?`\n\n${commentReply?'COMENTÁRIO INICIAL':'INSTRUÇÃO ADICIONAL'}:\n${additional}`:''}${summaryInstruction}`)+modeGuidance;
}
