// Offline operator tool. Never import a product runtime, issue signing keys or open a listener.
import {execFileSync} from 'node:child_process';
import {createHash,randomBytes} from 'node:crypto';
import {closeSync,constants,fstatSync,lstatSync,mkdirSync,openSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {userInfo} from 'node:os';
import {dirname,join} from 'node:path';
import {checkPrivateDirectory,forgePeer,readPrivateJson,readSettings,validateSettings} from '../control/native-settings.mjs';

const present=path=>Boolean(lstatSync(path,{throwIfNoEntry:false}));
const check=(ok,reason)=>{if(!ok)throw new Error(reason);};
const digest=key=>createHash('sha256').update(key.export({type:'spki',format:'der'})).digest('hex');

function publicInput(path){
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
    const info=fstatSync(fd);
    check(info.isFile()&&info.size<=512,'invalid-public-input');
    return readFileSync(fd,'utf8');
  }finally{closeSync(fd);}
}

function inspect(directory){
  checkPrivateDirectory(directory);
  check(readdirSync(directory).sort().join('\n')==='pending.json\nsettings.json','unexpected-setup-files');
  const pending=readPrivateJson(directory,'pending.json',2097152);
  check(Array.isArray(pending)&&pending.length===0,'nonempty-inbox');
  const {keys}=readSettings(directory);
  return {approver:digest(keys.approver),supervisor:digest(keys.supervisor)};
}

export function provision(base,[mode,...pins]){
  check((['--install','--configure'].includes(mode)&&pins.length===2)||
    (['--prepare','--inspect'].includes(mode)&&!pins.length),'invalid-command');
  checkPrivateDirectory(base);
  for(let parent=base;;parent=dirname(parent)){
    const marker=join(parent,'.git');
    // An empty placeholder is not a repository. Files, links and populated directories are unsafe.
    if(present(marker))check(lstatSync(marker).isDirectory()&&readdirSync(marker).length===0,'git-tree');
    check(!(present(join(parent,'HEAD'))&&present(join(parent,'objects'))&&present(join(parent,'refs'))),'git-tree');
    if(parent===dirname(parent))break;
  }
  const setup=join(base,'control-git-setup'),target=join(base,'control-git');
  check(!present(target),'already-provisioned');
  if(mode==='--prepare'){
    if(!present(setup)){
      mkdirSync(setup,{mode:0o700});
      checkPrivateDirectory(setup);
      writeFileSync(join(setup,'pending.json'),'[]\n',{mode:0o600,flag:'wx'});
    }
    checkPrivateDirectory(setup);
    const pending=readPrivateJson(setup,'pending.json',2097152);
    check(Array.isArray(pending)&&pending.length===0,'nonempty-inbox');
    return {prepared:true,settingsPresent:present(join(setup,'settings.json')),installed:false};
  }
  if(mode==='--configure'){
    checkPrivateDirectory(setup);
    check(readdirSync(setup).length===1&&present(join(setup,'pending.json')),'unexpected-setup-files');
    const pending=readPrivateJson(setup,'pending.json',2097152);
    check(Array.isArray(pending)&&pending.length===0,'nonempty-inbox');
    const config={port:19035,coordination:forgePeer,approver:publicInput(pins[0]),supervisor:publicInput(pins[1]),
      credentials:{operator:randomBytes(32).toString('hex'),observer:randomBytes(32).toString('hex')}};
    validateSettings(config);
    writeFileSync(join(setup,'settings.json'),JSON.stringify(config)+'\n',{mode:0o600,flag:'wx',flush:true});
    return {...inspect(setup),installed:false};
  }
  const authority=inspect(setup);
  if(mode==='--inspect')return {...authority,installed:false};
  check(authority.approver===pins[0]&&authority.supervisor===pins[1],'wrong-authorities');
  // Publish both files together on Linux. Never copy across devices or replace an installation.
  const before=lstatSync(setup);
  execFileSync('/usr/bin/mv',['-T','--no-copy','--update=none-fail','--',setup,target],
    {env:{LC_ALL:'C'},stdio:'ignore',timeout:5000});
  const after=lstatSync(target),published=inspect(target);
  check(before.dev===after.dev&&before.ino===after.ino&&published.approver===pins[0]&&
    published.supervisor===pins[1],'installation-changed');
  return {...published,installed:true};
}

if(process.argv[1]===import.meta.filename){
  try{
    console.log(JSON.stringify(provision(join(userInfo().homedir,'.config/orbit'),process.argv.slice(2))));
  }catch(error){
    const messages={
      'git-tree':'O diretório de configuração precisa ficar fora do Git.',
      'already-provisioned':'O destino já existe. Confira a instalação com node control/native-promotions.mjs --check.',
      'unexpected-setup-files':'A pasta de preparação deve conter somente pending.json e settings.json.',
      'wrong-authorities':'As impressões digitais não correspondem às autoridades na ordem indicada.',
      'nonempty-inbox':'A fila inicial deve estar vazia.',
      'invalid-command':'Use --prepare, --configure <aprovador.pem> <supervisor.pem>, --inspect ou --install <sha256-aprovador> <sha256-supervisor>.'
    };
    console.error(Object.hasOwn(messages,error.message)?messages[error.message]:
      'Falha na preparação do Control. Confira os diretórios, permissões e arquivos privados antes de prosseguir.');
    process.exitCode=1;
  }
}
