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
