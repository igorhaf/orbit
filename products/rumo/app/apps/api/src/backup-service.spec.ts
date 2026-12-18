import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BackupService,canUseGoogleDriveBackup} from './backup-service';
import type {Db} from './db';
import type {BackupDestinationRegistry} from './backup-destinations';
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
  const service=new BackupService(db,destinations,google,'workspace');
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
