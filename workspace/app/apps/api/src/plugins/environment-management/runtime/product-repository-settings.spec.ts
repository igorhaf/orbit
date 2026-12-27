import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BadRequestException} from '@nestjs/common';
import {validateRepositorySettings} from './product-repository-settings';

const base={remoteUrl:null,devBranch:'rumo-dev',homBranch:'rumo-hom',prodBranch:'rumo'};
test('settings aceitam remoto ausente e branches canônicos editáveis',()=>{
  assert.deepEqual(validateRepositorySettings('rumo',base),base);
  assert.equal(validateRepositorySettings('rumo',{...base,remoteUrl:'git@github.com:org/rumo.git'}).remoteUrl,'git@github.com:org/rumo.git');
});
test('settings recusam caminhos, credenciais e branches ambíguas',()=>{
  for(const [id,value] of [
    ['other',base],['rumo',{...base,remoteUrl:'https://user:secret@example.test/repo.git'}],
    ['rumo',{...base,devBranch:'../main'}],['rumo',{...base,prodBranch:'main..backup'}],
    ['rumo',{...base,prodBranch:'release/.hidden'}],['rumo',{...base,homBranch:'release.lock'}],
    ['rumo',{...base,homBranch:'rumo-dev'}],['rumo',{...base,extra:true}],
  ] as const)assert.throws(()=>validateRepositorySettings(id,value),BadRequestException);
});

test('348 e 349 ligam o despacho de cada quadro ao checkout DEV correto',async t=>{
  if(!process.env.DATABASE_URL)return t.skip('Requer PostgreSQL com schema temporário');
  const {Pool}=await import('pg');
  const {readFile}=await import('node:fs/promises');
  const {repositoryTarget}=await import('./product-repository-settings');
  const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1});
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    const schema='repository_test_'+crypto.randomUUID().replaceAll('-','');
    await client.query('CREATE SCHEMA '+schema);
    await client.query('SET LOCAL search_path='+schema);
    await client.query('CREATE TABLE project_environments(id text PRIMARY KEY);CREATE TABLE boards(id text PRIMARY KEY,project_environment_id text)');
    const bindings={workspace:'orbit',forge:'orbit-dev',core:'core',rumo:'rumo','gastro-oceanica':'gastro-oceanica'};
    for(const [id,env] of Object.entries(bindings)){
      await client.query('INSERT INTO project_environments VALUES ($1)',[env]);
      await client.query('INSERT INTO boards VALUES ($1,$2)',[id,env]);
    }
    for(const migration of ['348_workspace_product_repositories','349_workspace_repository_environment_binding'])
      await client.query(await readFile('sql/migrations/'+migration+'.sql','utf8'));
    for(const [id,env] of Object.entries(bindings))
      assert.deepEqual(await repositoryTarget(client,id),{componentId:id,projectEnvironmentId:env,branch:id+'-dev',stage:'dev',checkoutPath:'products/dev/'+id});
    assert.equal((await client.query('SELECT count(*) FROM workspace_product_repositories WHERE remote_url IS NULL')).rows[0].count,'5');
    await assert.rejects(repositoryTarget(client,'absent'),BadRequestException);
    await client.query("UPDATE workspace_product_repositories SET dev_branch='main' WHERE component_id='rumo'");
    await assert.rejects(repositoryTarget(client,'rumo'),BadRequestException);
  }finally{await client.query('ROLLBACK');client.release();await pool.end()}
});
