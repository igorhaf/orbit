import {HttpException} from '@nestjs/common';
import {access, link, mkdir, mkdtemp, rm} from 'node:fs/promises';
import {basename, dirname, join} from 'node:path';
import type {BackupArchives} from './backup-archives';
import {backupDirectory,backupPath,createDatabaseBackup,listDatabaseBackups,verifyDatabaseBackup} from './database-backup';
import {configBackupDirectory,configBackupPath,createConfigBackup,listConfigBackups,verifyConfigBackup} from './config-backup';
import {attachmentBackupDirectory,attachmentBackupPath,createAttachmentBackup,listAttachmentBackups,verifyAttachmentBackup} from './attachment-backup';
import {createVaultBackup,listVaultBackups,restoreVaultBackup,vaultBackupDirectory,vaultBackupPath,verifyVaultBackup} from './vault-backup';

async function exists(path: string) {
  try {
    await access(path);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw error;
  }
}

export const localBackupArchives:BackupArchives={
  async receive({destination, incompleteMessage, download, verify}) {
    const manifest = destination + '.manifest.json';
    const [hasArchive, hasManifest] = await Promise.all([exists(destination), exists(manifest)]);
    if (hasArchive && hasManifest) return verify(destination, true);
    if (hasArchive || hasManifest) throw new HttpException(incompleteMessage, 409);

    const root = dirname(destination);
    await mkdir(root, {recursive:true, mode:0o700});
    const work = await mkdtemp(join(root, '.orbit-cloud-'));
    const temporary = join(work, basename(destination));
    try {
      await download(temporary);
      const verified = await verify(temporary, false);
      // Exclusive links prevent a concurrent download from overwriting an existing pair.
      await link(temporary, destination);
      try {
        await link(temporary + '.manifest.json', manifest);
      } catch (error) {
        await rm(destination, {force:true});
        throw error;
      }
      return verified;
    } finally {
      await rm(work, {recursive:true, force:true});
    }
  },
  backupDirectory,backupPath,createDatabaseBackup,listDatabaseBackups,verifyDatabaseBackup,
  configBackupDirectory,configBackupPath,createConfigBackup,listConfigBackups,verifyConfigBackup,
  attachmentBackupDirectory,attachmentBackupPath,createAttachmentBackup,listAttachmentBackups,verifyAttachmentBackup,
  createVaultBackup,listVaultBackups,restoreVaultBackup,vaultBackupDirectory,vaultBackupPath,verifyVaultBackup,
};
