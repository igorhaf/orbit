import {mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {localBackupArchives} from './backup-archive-adapter';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BackupService,canUseGoogleDriveBackup} from './backup-service';
import type {Db} from './db';
import {BackupDestinationRegistry} from './backup-destinations';
import type {GoogleCredentials} from './google/credentials';

test('Google Drive backup follows the central-integration runtime policy',()=>{
  assert.equal(canUseGoogleDriveBackup('dev'),true);
  assert.equal(canUseGoogleDriveBackup('rumo'),false);
  assert.equal(canUseGoogleDriveBackup('rumo',true),true);
  assert.equal(canUseGoogleDriveBackup('prod'),false);
  assert.equal(canUseGoogleDriveBackup('prod',true),false);
  assert.equal(canUseGoogleDriveBackup('gastro-oceanica',true),false);
  assert.equal(canUseGoogleDriveBackup('workspace',true),false);
});

test('Workspace backup service keeps local backups and never polls Google Drive',async()=>{
  const calls:string[]=[];
  const forbidden=async()=>{calls.push('external');throw new Error('Google Drive must remain unreachable');};
  const db={one:forbidden,query:forbidden} as unknown as Db;
  const destinations={catalog:()=>{calls.push('catalog');return [{id:'google_drive',name:'Google Drive'}]}} as unknown as BackupDestinationRegistry;
  const google={configured:()=>{calls.push('configured');return true;},available:forbidden,token:forbidden} as unknown as GoogleCredentials;
  const service=new BackupService(db,destinations,google,'workspace',localBackupArchives);
  service.onModuleInit();
  assert.equal(service['configTimer'],undefined);
  const options=await service.options('owner');
  assert.deepEqual(options.destinations,[{id:'local',name:'Somente local'}]);
  assert.equal(options.googleConfigured,false);
  assert.deepEqual(options.googleConnections,[]);
  assert.deepEqual(options.automatic,{connectionId:null,enabled:false,needsSelection:false});
  await assert.rejects(service.create('owner',{destination:'google_drive',connectionId:'connection'}),error=>(error as {status?:number}).status===404);
  assert.deepEqual(calls,[]);
});

test('local backup uses the injected archive implementation without a concrete filesystem write',async()=>{
 const calls:string[]=[];
 const manifest={format:'orbit-aes-256-gcm-v1' as const,key_fingerprint:'fixture',created_at:'2026-12-18T00:00:00Z',reason:'manual',database:'fixture',server:{host:'fixture',port:'5432'},postgres_server:'16',postgres_client:'16',application_revision:null,archive:'fixture.backup.enc',archive_bytes:42,sha256:'a'.repeat(64)};
 const archives={...localBackupArchives,createDatabaseBackup:async(reason?:string)=>{calls.push(reason??'');return manifest},createConfigBackup:async()=>null};
 const service=new BackupService({} as Db,new BackupDestinationRegistry(),{} as GoogleCredentials,'workspace',archives);
 service.setVaultAvailability(()=>false);
 const result=await service.create('owner',{destination:'local'});
 assert.equal(result.archive,manifest.archive);assert.deepEqual(calls,['manual']);
});

test('backup options select from a single owner-scoped connection snapshot', async () => {
  let reads = 0;
  const connections = {
    configured: () => true,
    async available(owner:string, scopes:string[]) {
      assert.equal(owner, 'owner');
      assert.deepEqual(scopes, ['https://www.googleapis.com/auth/drive.file']);
      reads++;
      return [{id:'first', name:'Drive', pluginId:'google'}];
    },
    async token():Promise<string> { throw new Error('unexpected token request'); },
  };
  const db = {one:async () => null} as unknown as Db;
  const service = new BackupService(db, new BackupDestinationRegistry(), connections, 'dev', localBackupArchives);
  const result = await service.options('owner');
  assert.equal(reads, 1);
  assert.equal(result.automatic.connectionId, result.googleConnections[0].id);
  assert.equal(result.automatic.enabled, true);
});

test('archive receipt rolls back a failed manifest publication and rechecks local copies', async t => {
  const root = await mkdtemp(join(tmpdir(), 'orbit-receive-'));
  t.after(() => rm(root, {recursive:true, force:true}));
  const destination = join(root, 'copy.enc');
  const manifest = destination + '.manifest.json';
  const options = {
    destination,
    incompleteMessage:'incomplete',
    async download(path:string) {
      await writeFile(path, 'copy');
      await writeFile(path + '.manifest.json', 'manifest');
    },
    async verify(path:string, local:boolean) {
      assert.equal(await readFile(path, 'utf8'), 'copy');
      return local;
    },
  };
  await assert.rejects(localBackupArchives.receive({...options, async verify() {
    await writeFile(manifest, 'other');
    return false;
  }}), {code:'EEXIST'});
  assert.deepEqual(await readdir(root), ['copy.enc.manifest.json']);
  assert.equal(await readFile(manifest, 'utf8'), 'other');
  await assert.rejects(localBackupArchives.receive(options), {status:409});
  await rm(manifest);
  await assert.rejects(localBackupArchives.receive({...options, async verify(){throw new Error('invalid');}}), /invalid/);
  assert.deepEqual(await readdir(root), []);
  assert.equal(await localBackupArchives.receive(options), false);
  assert.equal(await localBackupArchives.receive({...options, async download(){assert.fail('duplicate download');}}), true);
  assert.deepEqual((await readdir(root)).sort(), ['copy.enc','copy.enc.manifest.json']);
});
