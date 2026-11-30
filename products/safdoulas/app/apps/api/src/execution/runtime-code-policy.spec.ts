import test from 'node:test';
import assert from 'node:assert/strict';
import { canExecuteCodeLocally, assertLocalCodeExecutionAllowed, aiCodeAssistanceUnavailableMessage, assertAiTextAssistanceExecution, assertAiTextAssistanceOnly, canUseAiCodeDevelopment, canExposeAiCodeDevelopmentPlugin, canExposeAssistiveAiPlugin, canExposeProjectResourceKind, assertAiCodeDevelopmentAllowed, assertAiCodeDevelopmentPluginCanBeEnabled, containsAiGeneratedCode, filterAiTextAssistanceOutput, requestsAiCodeGeneration, codexCodeExecutionToolArgs } from './runtime-code-policy';

test('allows AI code development only for the persisted Forge and Workspace runtime IDs', () => {
  for (const runtime of ['dev', 'prod']) {
    assert.equal(canUseAiCodeDevelopment(runtime), true, runtime);
    assert.doesNotThrow(() => assertAiCodeDevelopmentAllowed(runtime), runtime);
  }
  for (const runtime of ['forge', 'workspace', 'safdoulas', 'suinda', 'rumo', 'gastro-oceanica', 'unknown']) {
    assert.equal(canUseAiCodeDevelopment(runtime), false, runtime);
    assert.equal(canExposeAiCodeDevelopmentPlugin(runtime, 'software-development'), false, runtime);
    assert.equal(canExposeAiCodeDevelopmentPlugin(runtime, 'codex-ide'), false, runtime);
    assert.equal(canExposeAiCodeDevelopmentPlugin(runtime, 'ai'), true, runtime);
    assert.throws(() => assertAiCodeDevelopmentAllowed(runtime), /Forge e no Workspace/);
    assert.throws(() => assertAiCodeDevelopmentPluginCanBeEnabled(runtime, 'software-development', true), /Forge e no Workspace/);
    assert.doesNotThrow(() => assertAiCodeDevelopmentPluginCanBeEnabled(runtime, 'software-development', false));
  }
  assert.doesNotThrow(() => assertAiCodeDevelopmentPluginCanBeEnabled('dev', 'software-development', true));
  assert.equal(canExposeAiCodeDevelopmentPlugin('dev', 'software-development'), true);
  assert.equal(canExposeAiCodeDevelopmentPlugin('prod', 'codex-ide'), true);
  assert.equal(canExposeAssistiveAiPlugin('control', 'ai'), false);
  assert.equal(canExposeAssistiveAiPlugin('control', 'control-console'), true);
  assert.equal(canExposeAssistiveAiPlugin('rumo', 'ai'), true);
});

test('Codex code-execution tools are disabled in assistive-only runtimes',()=>{
  assert.deepEqual(codexCodeExecutionToolArgs('dev'),[]);
  const disabled=['--disable','shell_tool','--disable','unified_exec','--disable','code_mode','--disable','code_mode_tool_search','--disable','code_mode_host'];
  for(const runtime of ['prod','safdoulas','suinda','rumo','gastro-oceanica'])assert.deepEqual(codexCodeExecutionToolArgs(runtime),disabled,runtime);
});

test('assistive-only runtimes do not expose project development agents, skills, rules or knowledge',()=>{
  const developmentKinds=['agents','skills','rules','knowledge'];
  for(const runtime of ['dev','prod'])for(const kind of developmentKinds)assert.equal(canExposeProjectResourceKind(runtime,kind),true,`${runtime}:${kind}`);
  for(const runtime of ['forge','workspace','safdoulas','suinda','rumo','gastro-oceanica','unknown']){
    for(const kind of developmentKinds)assert.equal(canExposeProjectResourceKind(runtime,kind),false,`${runtime}:${kind}`);
    assert.equal(canExposeProjectResourceKind(runtime,'plugins'),true,`${runtime}:plugins`);
  }
});

test('text-only AI runtimes reject explicit code-generation requests without blocking ordinary writing', () => {
  const restricted = ['forge', 'workspace', 'safdoulas', 'suinda', 'rumo', 'gastro-oceanica'];
  for (const runtime of restricted) {
    assert.throws(() => assertAiTextAssistanceOnly(runtime, 'Gere um componente React para cadastrar pacientes.'), /não gera nem altera código/);
    assert.throws(() => assertAiTextAssistanceOnly(runtime, 'Please write a Python script to export the records.'), /não gera nem altera código/);
    assert.doesNotThrow(() => assertAiTextAssistanceOnly(runtime, 'Escreva uma descrição clara para esta tarefa.'));
    assert.doesNotThrow(() => assertAiTextAssistanceOnly(runtime, 'Summarize the authorized appointment report.'));
  }
  for (const runtime of ['dev', 'prod']) {
    assert.doesNotThrow(() => assertAiTextAssistanceOnly(runtime, 'Gere um componente React para cadastrar pacientes.'));
  }
  assert.equal(requestsAiCodeGeneration('Implemente um endpoint para cadastro.'), true);
  assert.equal(requestsAiCodeGeneration('Organize estes pontos em uma lista.'), false);
  assert.equal(requestsAiCodeGeneration('Não escreva código; prepare apenas a documentação.'), false);
});

test('text-only AI runtimes cannot bypass read-only prompt execution', () => {
  for (const runtime of ['prod', 'forge', 'workspace', 'safdoulas', 'suinda', 'rumo', 'gastro-oceanica']) {
    assert.doesNotThrow(() => assertAiTextAssistanceExecution(runtime, 'planning', false, false));
    assert.throws(() => assertAiTextAssistanceExecution(runtime, 'bypass', false, false), /não gera nem altera código/);
    assert.throws(() => assertAiTextAssistanceExecution(runtime, 'planning', true, false), /não gera nem altera código/);
    assert.throws(() => assertAiTextAssistanceExecution(runtime, 'planning', false, true), /não gera nem altera código/);
  }
  assert.doesNotThrow(() => assertAiTextAssistanceExecution('dev', 'bypass', true, true));
});

test('text-only AI runtimes filter recognizable source-code responses and preserve prose', () => {
  const source = '```typescript\nexport function greet() { return "oi"; }\n```';
  const restricted = ['forge', 'workspace', 'safdoulas', 'suinda', 'rumo', 'gastro-oceanica'];
  assert.equal(containsAiGeneratedCode(source), true);
  for (const runtime of restricted) {
    assert.equal(filterAiTextAssistanceOutput(runtime, source), aiCodeAssistanceUnavailableMessage());
    assert.equal(filterAiTextAssistanceOutput(runtime, 'A agenda tem 8 horários disponíveis.'), 'A agenda tem 8 horários disponíveis.');
  }
  for (const runtime of ['dev', 'prod']) assert.equal(filterAiTextAssistanceOutput(runtime, source), source);
  assert.equal(containsAiGeneratedCode('import { Injectable } from "@nestjs/common";'), true);
  assert.equal(containsAiGeneratedCode('const enabled = true;'), true);
  assert.equal(containsAiGeneratedCode('from pathlib import Path'), true);
  assert.equal(containsAiGeneratedCode('$ npm install some-package'), true);
  assert.equal(containsAiGeneratedCode('docker compose up -d'), true);
  assert.equal(containsAiGeneratedCode('SELECT id FROM patients;'), true);
  assert.equal(containsAiGeneratedCode('kind: Deployment\napiVersion: apps/v1'), true);
  assert.equal(containsAiGeneratedCode('print("hello")'), true);
  assert.equal(containsAiGeneratedCode('console.log("hello");'), true);
  assert.equal(containsAiGeneratedCode('for patient in patients:\n  print(patient)'), true);
  assert.equal(containsAiGeneratedCode('func main() {\n  fmt.Println("hello")\n}'), true);
  assert.equal(containsAiGeneratedCode('pub fn main() {\n  println!("hello");\n}'), true);
  assert.equal(containsAiGeneratedCode('public class PatientRecord {\n}'), true);
  assert.equal(containsAiGeneratedCode('async function summarize() {\n  return "summary";\n}'), true);
  assert.equal(filterAiTextAssistanceOutput('rumo', 'git reset --hard'), aiCodeAssistanceUnavailableMessage());
  assert.equal(containsAiGeneratedCode('Print the agenda before the meeting.'), false);
  assert.equal(containsAiGeneratedCode('The system logs each event.'), false);
  assert.equal(containsAiGeneratedCode('O total do relatório foi atualizado.'), false);
  assert.equal(containsAiGeneratedCode('A agenda tem 8 horários disponíveis.'), false);
});

test('Workspace exposes development plugins without local execution authority',()=>{
  assert.equal(canExecuteCodeLocally('dev'),true);
  assert.doesNotThrow(()=>assertLocalCodeExecutionAllowed('dev'));
  for(const runtime of ['prod','control','rumo','suinda','unknown']){
    assert.equal(canExecuteCodeLocally(runtime),false);
    assert.throws(()=>assertLocalCodeExecutionAllowed(runtime),/exclusiva do Forge/);
    assert.throws(()=>assertAiTextAssistanceExecution(runtime,'bypass',false,false));
    assert.doesNotThrow(()=>assertAiTextAssistanceExecution(runtime,'planning',false,false));
  }
});
