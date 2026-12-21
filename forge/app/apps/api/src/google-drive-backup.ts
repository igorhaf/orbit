import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { open, stat } from 'node:fs/promises';
import { basename } from 'node:path';
import { observedJsonRequest, type IntegrationObserver } from './plugins/integration-observation';

const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
export const legacyDriveConfigured=()=>[process.env.ORBIT_DRIVE_CLIENT_ID,process.env.ORBIT_DRIVE_CLIENT_SECRET,process.env.ORBIT_DRIVE_REFRESH_TOKEN,process.env.ORBIT_DRIVE_FOLDER_ID].every(Boolean);

function configuration() {
  const { ORBIT_DRIVE_CLIENT_ID, ORBIT_DRIVE_CLIENT_SECRET, ORBIT_DRIVE_REFRESH_TOKEN, ORBIT_DRIVE_FOLDER_ID } = process.env;
  if (!ORBIT_DRIVE_CLIENT_ID || !ORBIT_DRIVE_CLIENT_SECRET || !ORBIT_DRIVE_REFRESH_TOKEN || !ORBIT_DRIVE_FOLDER_ID) {
    throw new Error('Configure ORBIT_DRIVE_CLIENT_ID, ORBIT_DRIVE_CLIENT_SECRET, ORBIT_DRIVE_REFRESH_TOKEN and ORBIT_DRIVE_FOLDER_ID before creating backups.');
  }
  return { clientId: ORBIT_DRIVE_CLIENT_ID, clientSecret: ORBIT_DRIVE_CLIENT_SECRET, refreshToken: ORBIT_DRIVE_REFRESH_TOKEN, folderId: ORBIT_DRIVE_FOLDER_ID };
}

async function accessToken(observer?: IntegrationObserver) {
  const config = configuration();
  return observedJsonRequest(observer,'google_drive','https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, refresh_token: config.refreshToken, grant_type: 'refresh_token' }),
  },async(response,json)=>{
    const result = await json() as { access_token?: string; error_description?: string };
    if (!response.ok || !result.access_token) throw new Error(`Google Drive OAuth failed: ${result.error_description || response.statusText}`);
    return result.access_token;
  },{sensitive:true});
}

export async function uploadFile(token: string, folderId: string, path: string, mimeType: string, observer?: IntegrationObserver) {
  const name = basename(path);
  const size = (await stat(path)).size;
  const session = await observedJsonRequest(observer,'google_drive',`${DRIVE_UPLOAD_API}/files?uploadType=resumable&fields=id,name,size,md5Checksum`, {
    method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'x-upload-content-type': mimeType, 'x-upload-content-length': String(size) },
    body: JSON.stringify({ name, parents: [folderId], mimeType }),
  },async(response,_json,text)=>{
    if (!response.ok) throw new Error(`Google Drive upload session failed (${response.status}): ${(await text()).slice(0, 1000)}`);
    const session = response.headers.get('location');
    if (!session) throw new Error('Google Drive did not return a resumable upload URL.');
    const sessionUrl = new URL(session);
    if (sessionUrl.protocol !== 'https:' || !/^([a-z0-9-]+\.)*googleapis\.com$/i.test(sessionUrl.hostname)) throw new Error('Google Drive returned an invalid upload URL.');
    return session;
  });
  const file = await open(path, 'r');
  const chunkSize = 8 * 1024 * 1024;
  let uploaded: { id?:string; size?: string; md5Checksum?: string } | undefined;
  try {
    for (let offset = 0; offset < size;) {
      const length = Math.min(chunkSize, size - offset);
      const chunk = Buffer.alloc(length);
      await file.read(chunk, 0, length, offset);
      const result = await observedJsonRequest(observer,'google_drive',session, {
        method: 'PUT', headers: { 'content-length': String(length), 'content-range': `bytes ${offset}-${offset + length - 1}/${size}` }, body: chunk,
      },async(response,json,text)=>{
        if (response.status === 308) {
          const accepted=response.headers.get('range')?.match(/^bytes=0-(\d+)$/);
          const next=accepted?Number(accepted[1])+1:0;
          if(next<=offset||next>offset+length)throw new Error('Google Drive did not confirm the uploaded chunk.');
          return {next};
        }
        if (!response.ok) throw new Error(`Google Drive rejected backup data (${response.status}): ${(await text()).slice(0, 1000)}`);
        return {next:offset+length,uploaded:await json() as {id?:string;size?:string;md5Checksum?:string}};
      },{acceptStatus:status=>status===308});
      offset=result.next;
      if("uploaded" in result)uploaded=result.uploaded;
    }
  } finally { await file.close(); }
  const md5 = createHash('md5');
  for await (const chunk of createReadStream(path)) md5.update(chunk as Buffer);
  if (!uploaded || !uploaded.id || uploaded.size !== String(size) || uploaded.md5Checksum !== md5.digest('hex')) {
    throw new Error(`Google Drive did not confirm the complete contents of ${name}.`);
  }
  return uploaded.id;
}

export async function uploadBackupToGoogleDrive(archivePath: string, observer?: IntegrationObserver) {
  const config = configuration();
  const token = await accessToken(observer);
  await uploadFile(token, config.folderId, archivePath, 'application/octet-stream',observer);
  await uploadFile(token, config.folderId, `${archivePath}.manifest.json`, 'application/json',observer);
}
