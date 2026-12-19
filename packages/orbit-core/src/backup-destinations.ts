export type BackupManifest = {
  format: 'orbit-aes-256-gcm-v1';
  key_fingerprint: string;
  created_at: string;
  reason: string;
  database: string;
  server: { host: string; port: string };
  postgres_server: string;
  postgres_client: string;
  application_revision: string | null;
  archive: string;
  archive_bytes: number;
  sha256: string;
};

export type BackupCopy={archiveFileId:string;manifestFileId:string;folderId:string};
export type AttachmentBackupLocation={boardId:string|null;boardTitle:string;cardId:string;cardTitle:string;kind:'card'|'comment'};
export type BackupArtifactOperations={
  uploadVault(ownerId:string,connectionId:string,archivePath:string):Promise<BackupCopy>;
  uploadConfig(ownerId:string,connectionId:string,archivePath:string):Promise<BackupCopy>;
  uploadAttachment(ownerId:string,connectionId:string,archivePath:string,location:AttachmentBackupLocation):Promise<BackupCopy&{path:string}>;
  moveCardAttachment(ownerId:string,connectionId:string,copy:Pick<BackupCopy,'archiveFileId'|'manifestFileId'>,location:AttachmentBackupLocation):Promise<{folderId:string;path:string}>;
};
export interface BackupDestination extends Partial<BackupArtifactOperations> {
  id:string;
  name:string;
  upload(ownerId:string,connectionId:string,archivePath:string,manifest:BackupManifest):Promise<BackupCopy>;
  download(ownerId:string,connectionId:string,copy:BackupCopy,archivePath:string):Promise<void>;
}

export class BackupDestinationRegistry {
  private destinations=new Map<string,BackupDestination>();
  register(destination:BackupDestination){if(this.destinations.has(destination.id))throw new Error(`Destino de backup duplicado: ${destination.id}`);this.destinations.set(destination.id,destination)}
  get(id:string){const destination=this.destinations.get(id);if(!destination)throw new Error(`Destino de backup não registrado: ${id}`);return destination}
  getWithCapability<K extends keyof BackupArtifactOperations>(id:string,capability:K):BackupDestination&Pick<BackupArtifactOperations,K>{
    const destination=this.get(id);
    if(typeof destination[capability]!=='function')throw new Error(`Capacidade de backup indisponível: ${id}.${capability}`);
    return destination as BackupDestination&Pick<BackupArtifactOperations,K>;
  }
  catalog(){return [...this.destinations.values()].map(({id,name})=>({id,name}))}
}

export const BACKUP_CONNECTIONS = Symbol.for('orbit.backup-connections');
export const GOOGLE_DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

export interface BackupConnections {
  configured(): boolean;
  available(ownerId: string, scopes: string[]): Promise<{id: string; name: string; pluginId: string}[]>;
  token(ownerId: string, connectionId: string, scopes: string[]): Promise<string>;
}
