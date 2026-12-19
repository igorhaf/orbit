import type {BackupManifest} from './backup-destinations';
import type {DatabasePort} from './database-port';

export type BackupAttachmentKind='card'|'comment';
export type AttachmentBackupManifest={format:'orbit-attachment-aes-256-gcm-v1';archive:string;created_at:string;owner_id:string;source_kind:BackupAttachmentKind;source_id:string;card_id:string;file_bytes:number;archive_bytes:number;sha256:string;content_fingerprint:string;key_fingerprint:string};
export type ConfigBackupManifest={format:'orbit-config-aes-256-gcm-v1';archive:string;created_at:string;file_count:number;archive_bytes:number;sha256:string;fingerprint:string;key_fingerprint:string};
export type VaultBackupManifest={format:'orbit-vault-aes-256-gcm-v1';archive:string;owner_id:string;created_at:string;item_count:number;archive_bytes:number;sha256:string;key_fingerprint:string};

export const BACKUP_ARCHIVES=Symbol.for('orbit.backup-archives');
/** Local archive operations required by backup use cases, supplied at the host boundary. */
export interface BackupArchives {
  receive<T>(options: {
    destination: string;
    incompleteMessage: string;
    download(path: string): Promise<void>;
    verify(path: string, local: boolean): Promise<T>;
  }): Promise<T>;
  backupDirectory():string;
  backupPath(archive:string):string;
  createDatabaseBackup(reason?:string):Promise<BackupManifest>;
  listDatabaseBackups():Promise<(BackupManifest|{archive:string;invalid_manifest:boolean})[]>;
  verifyDatabaseBackup(path:string):Promise<BackupManifest>;
  configBackupDirectory():string;
  configBackupPath(archive:string):string;
  createConfigBackup():Promise<ConfigBackupManifest|null>;
  listConfigBackups():Promise<ConfigBackupManifest[]>;
  verifyConfigBackup(path:string):Promise<ConfigBackupManifest>;
  attachmentBackupDirectory():string;
  attachmentBackupPath(archive:string):string;
  createAttachmentBackup(db:DatabasePort,ownerId:string,kind:BackupAttachmentKind,id:string):Promise<AttachmentBackupManifest>;
  listAttachmentBackups():Promise<AttachmentBackupManifest[]>;
  verifyAttachmentBackup(path:string):Promise<AttachmentBackupManifest>;
  vaultBackupDirectory():string;
  vaultBackupPath(archive:string):string;
  createVaultBackup(db:DatabasePort,ownerId:string):Promise<VaultBackupManifest>;
  listVaultBackups(ownerId?:string):Promise<VaultBackupManifest[]>;
  verifyVaultBackup(path:string):Promise<VaultBackupManifest>;
  restoreVaultBackup(db:DatabasePort,ownerId:string,path:string):Promise<{restoredItems:number;restoredCategories:number;archive:string}>;
}
