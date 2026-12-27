// Offline audit only. The external copy is never a knowledge search source.
import {createHash} from 'node:crypto';
import {lstatSync,realpathSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';

const root=resolve(import.meta.dirname,'..');
const {archive,commit}=JSON.parse(readFileSync(join(root,'control/knowledge-history.json')));
assert.match(commit,/^[a-f0-9]{40}$/);
const base=resolve(root,'../backups-orbit/documentos/orbita-knowledge-'+commit.slice(0,12));
function privateEntry(path){
  const st=lstatSync(path);
  assert.equal(realpathSync(path),path);
  assert.equal(st.uid,process.getuid());
  assert.equal(st.mode&0o077,0);
  return st;
}
assert(privateEntry(base).isDirectory());
function verifiedFile(file,digest,bytes){
  const path=join(base,file);
  assert(path.startsWith(base+'/'));
  const st=privateEntry(path);
  assert(st.isFile()&&st.nlink===1&&!(st.mode&0o200));
  if(bytes!==undefined)assert.equal(st.size,bytes);
  const raw=readFileSync(path);
  assert.equal(createHash('sha256').update(raw).digest('hex'),digest,file);
  return raw;
}
const manifest=JSON.parse(verifiedFile('SHA256.json',archive.digest));
assert.equal(manifest.schema,'orbita.document-archive/1');
assert.equal(manifest.head,commit);
assert.equal(Object.keys(manifest.files).length,archive.files);
const moved=JSON.parse(verifiedFile('moved.json',archive.retiredDigest));
assert.equal(moved.length,archive.retired);
assert.equal(new Set(moved).size,moved.length);
let bytes=0,retiredBytes=0;
for(const [file,meta] of Object.entries(manifest.files)){
  assert(file.split('/').every(part=>part&&part!=='.'&&part!=='..'));
  bytes+=verifiedFile('files/'+file,meta.sha256,meta.bytes).length;
}
for(const file of moved){
  assert(Object.hasOwn(manifest.files,file));
  retiredBytes+=manifest.files[file].bytes;
}
console.log(JSON.stringify({commit,files:archive.files,bytes,retired:moved.length,retiredBytes,verified:true}));
