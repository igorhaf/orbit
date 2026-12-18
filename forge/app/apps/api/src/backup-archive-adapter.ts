import type {BackupArchives} from './backup-archives';
import {backupDirectory,backupPath,createDatabaseBackup,listDatabaseBackups,verifyDatabaseBackup} from './database-backup';
import {configBackupDirectory,configBackupPath,createConfigBackup,listConfigBackups,verifyConfigBackup} from './config-backup';
import {attachmentBackupDirectory,attachmentBackupPath,createAttachmentBackup,listAttachmentBackups,verifyAttachmentBackup} from './attachment-backup';
import {createVaultBackup,listVaultBackups,restoreVaultBackup,vaultBackupDirectory,vaultBackupPath,verifyVaultBackup} from './vault-backup';

export const localBackupArchives:BackupArchives={
  backupDirectory,backupPath,createDatabaseBackup,listDatabaseBackups,verifyDatabaseBackup,
  configBackupDirectory,configBackupPath,createConfigBackup,listConfigBackups,verifyConfigBackup,
  attachmentBackupDirectory,attachmentBackupPath,createAttachmentBackup,listAttachmentBackups,verifyAttachmentBackup,
  createVaultBackup,listVaultBackups,restoreVaultBackup,vaultBackupDirectory,vaultBackupPath,verifyVaultBackup,
};
