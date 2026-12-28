// Shared by the external installer and Control. No product code or runtime dependencies.
import {createPublicKey} from 'node:crypto';
import {openSync,closeSync,constants,fstatSync,lstatSync,realpathSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {userInfo} from 'node:os';

const requireState=(ok,code)=>{if(!ok)throw new Error(code);};
export const forgePeer=Object.freeze({
  host:join(userInfo().homedir,'.local/share/orbit-dev-postgres/socket'),
  port:5433,database:'orbit_native_dev',user:'orbit_control_git'
});
const privateEntry=info=>info.uid===process.getuid()&&!(info.mode&0o077);
export function checkPrivateDirectory(directory){
  const stat=lstatSync(directory);
  requireState(stat.isDirectory()&&realpathSync(directory)===directory&&privateEntry(stat)&&
    (stat.mode&0o7777)===0o700,'invalid-control-directory');
}
export function readPrivateJson(directory,name,maxSize){
  checkPrivateDirectory(directory);
  const fd=openSync(join(directory,name),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
    const stat=fstatSync(fd);
    requireState(privateEntry(stat)&&(stat.mode&0o7777)===0o600&&stat.isFile()&&stat.nlink===1&&stat.size<=maxSize,'invalid-control-file');
    return JSON.parse(readFileSync(fd,'utf8'));
  }finally{closeSync(fd);}
}
function publicKey(pem){
  requireState(typeof pem==='string'&&pem.startsWith('-----BEGIN PUBLIC KEY-----'),'public-key-required');
  const key=createPublicKey(pem);
  requireState(key.asymmetricKeyType==='ed25519'&&key.export({format:'pem',type:'spki'}).trim()===pem.trim(),'invalid-public-key');
  return key;
}
const fields=(object,names)=>object&&typeof object==='object'&&!Array.isArray(object)&&
  Object.keys(object).length===names.length&&names.every(name=>Object.hasOwn(object,name));

export function readSettings(directory){
  return validateSettings(readPrivateJson(directory,'settings.json',8192));
}
export function validateSettings(config){
  const names=['port','approver','supervisor','coordination','credentials'];
  if(config?.authority==='local-owner')names.push('authority');
  requireState(fields(config,names)&&
    fields(config.credentials,['operator','observer'])&&fields(config.coordination,['host','port','user','database']),
    'invalid-control-settings');
  const keys={approver:publicKey(config.approver),supervisor:publicKey(config.supervisor)};
  const {credentials,coordination,port}=config;
  requireState(!keys.approver.equals(keys.supervisor)&&Number.isInteger(port)&&port>=1024&&port<=65535&&
    ['operator','observer'].every(role=>typeof credentials?.[role]==='string'&&/^[a-f0-9]{64}$/.test(credentials[role]))&&
    credentials.operator!==credentials.observer,'invalid-control-settings');
  const peer=Object.entries(forgePeer).every(([key,value])=>coordination[key]===value);
  requireState((peer||coordination.host==='/var/run/postgresql')&&Number.isInteger(coordination.port)&&
    coordination.port>0&&coordination.port<=65535&&[coordination.user,coordination.database].every(
      name=>typeof name==='string'&&/^[a-z_][a-z0-9_]{0,62}$/.test(name)),'invalid-coordination-pool');
  return {config,keys};
}
