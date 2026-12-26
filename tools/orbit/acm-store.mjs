import {lstatSync} from 'node:fs';
import {join,isAbsolute} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {ProviderFault} from './acm-adapters.mjs';

// Open a pre-provisioned state database inside a directory owned by the
// service. Only connection metadata and opaque credential references live here.
export function acmConnectionStore(directory){
  if(!isAbsolute(directory))throw new Error('Absolute ACM state directory required');
  const folder=lstatSync(directory);
  if(!folder.isDirectory()||(folder.mode&0o077)||folder.uid!==process.getuid())
    throw new Error('ACM state directory must be private');
  const file=join(directory,'connections.sqlite');
  const info=lstatSync(file);
  if(!info.isFile()||(info.mode&0o077)||info.uid!==folder.uid||info.nlink!==1)
    throw new Error('ACM state file must be private');
  const db=new DatabaseSync(file,{allowExtension:false});
  db.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS connections (id TEXT PRIMARY KEY, version INTEGER NOT NULL, data TEXT NOT NULL) STRICT');
  const get=db.prepare('SELECT data FROM connections WHERE id=?');
  const create=db.prepare('INSERT INTO connections(id,version,data) VALUES(?,?,?) ON CONFLICT DO NOTHING');
  const replace=db.prepare('UPDATE connections SET version=?, data=? WHERE id=? AND version=?');
  return {
    read(id){
      const row=get.get(id);
      return row?JSON.parse(row.data):null;
    },
    write(row,expected){
      const serialized=JSON.stringify(row);
      const changed=expected===0?create.run(row.id,row.version,serialized):replace.run(row.version,serialized,row.id,expected);
      if(changed.changes!==1)throw new ProviderFault('stale-connection');
    },
    close(){db.close();}
  };
}
