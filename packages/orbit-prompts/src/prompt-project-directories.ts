import {HttpException} from '@nestjs/common';
import {access,mkdir,realpath,stat,readdir} from 'node:fs/promises';
import {constants} from 'node:fs';
import {basename,dirname,isAbsolute,parse,resolve} from 'node:path';
import {homedir} from 'node:os';

type Payload=Record<string,unknown>;
const fail=(message:string,status=400):never=>{throw new HttpException({message},status);};

/** Local filesystem adapter. Callers retain endpoint and product authorization. */
export async function listPromptProjectDirectories(input?:string){
  const directory=resolve(typeof input==='string'&&input.trim()?input:homedir());
  const entries=await readdir(directory,{withFileTypes:true}).catch(error=>{const code=(error as NodeJS.ErrnoException).code;if(code==='EACCES'||code==='EPERM')fail('A Orbita não tem permissão para listar esta pasta.',403);if(code==='ENOTDIR')fail('O caminho informado não é uma pasta.');if(code==='ENOENT')fail('Esta pasta não existe.',404);return fail('Não foi possível listar esta pasta.',400);});
  const folders=entries.filter(entry=>entry.isDirectory()).map(entry=>({name:entry.name,path:resolve(directory,entry.name)})).sort((a,b)=>a.name.localeCompare(b.name));
  const parentDirectory=dirname(directory)===directory?null:dirname(directory);
  return {path:directory,parent:parentDirectory,name:basename(directory)||directory,folders};
}

export async function createPromptProjectDirectory(input:Payload){
  const parent=resolve(typeof input.path==='string'&&input.path.trim()?input.path:homedir());
  const name=typeof input.name==='string'?input.name.trim():'';
  if(!name||name==='.'||name==='..'||name.includes('/')||name.includes('\\')||name.length>120)fail('Informe um nome de pasta válido.');
  try { await stat(parent); } catch(error) { if((error as NodeJS.ErrnoException).code==='ENOENT')fail('A pasta atual não existe.',404); throw error; }
  const target=resolve(parent,name);
  try { await mkdir(target); } catch(error){const code=(error as NodeJS.ErrnoException).code;if(code==='EEXIST')fail('Já existe uma pasta com esse nome.',409);if(code==='EACCES'||code==='EPERM')fail('A Orbita não tem permissão para criar essa pasta.');fail('Não foi possível criar a pasta.');}
  return {path:target};
}

export async function resolvePromptLocalPath(value:unknown,createIfMissing=false):Promise<string>{
  if(typeof value!=='string'||!value.trim()||value.length>2000||!isAbsolute(value))return fail('Informe uma pasta local absoluta.');
  const supplied=resolve(value);
  if(supplied===parse(supplied).root)fail('Não é permitido usar a raiz do sistema como projeto.');
  if(createIfMissing){
    try { await mkdir(supplied,{recursive:true}); }
    catch(error){const code=(error as NodeJS.ErrnoException).code;if(code==='EACCES'||code==='EPERM')fail('A Orbita não tem permissão para criar essa pasta.');if(code==='ENOTDIR'||code==='EEXIST')fail('O caminho informado contém um item que não é pasta.');fail('Não foi possível criar a pasta neste caminho.');}
  }
  let canonical='';
  try {
    canonical=await realpath(supplied);
    const info=await stat(canonical);
    if(!info.isDirectory())fail('O caminho informado não é uma pasta.');
    await access(canonical,constants.R_OK|constants.W_OK|constants.X_OK);
  } catch(error){
    if(error instanceof HttpException)throw error;
    const code=(error as NodeJS.ErrnoException).code;
    if(code==='ENOENT'&&!createIfMissing){
      throw new HttpException({code:'PROJECT_DIRECTORY_MISSING',message:`A pasta “${supplied}” não existe. Deseja criá-la?`},409);
    }
    if(code==='EACCES'||code==='EPERM')fail('A Orbita não tem permissão para acessar ou gravar nessa pasta.');
    if(code==='ENOTDIR')fail('O caminho informado contém um item que não é pasta.');
    fail('A pasta local não existe ou não está acessível.');
  }
  if(canonical===parse(canonical).root)fail('Não é permitido usar a raiz do sistema como projeto.');
  return canonical;
}
