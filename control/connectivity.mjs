// A provider-free release needs the same classification in the signed Forge
// reconciliation and in the signed live observation. A path can veto it.
const connection=/(?:^|[\/._-])(?:acm|providers?|connectivity|tunnels?|oauth|provider-sessions?)(?:[\/._-]|$)/i;
export function localRelease(files){
  if(!Array.isArray(files)||!files.length)return false;
  return files.every(file=>{
    if(typeof file!=='string'||/[\\\x00-\x1f]/.test(file)||
      file.split('/').some(part=>!part||part==='.'||part==='..'))return false;
    // A policy test is not a provider implementation. Never drop its directory.
    const path=file.replace(/[^/]+\.(?:spec|test)\.[cm]?[jt]sx?$/i,'test');
    return !connection.test(path);
  });
}

export function connectivityReady(observed,classification,files,active=true){
  if(active===true&&observed?.acm?.healthy===true)return true;
  return classification==='local-only' && observed?.connectivity==='local-only' &&
    (observed.acm===undefined||observed.acm?.required===false) && localRelease(files);
}

// Compare both sides of renames. The signed manifest cannot narrow the
// physical change set by listing only the new name or dropping a deletion.
export function changeFiles(git,repo,previous,next){
  const raw=git(repo,'diff','--no-renames','--name-only','-z',previous,next,'--');
  return raw?raw.split('\0').slice(0,-1).sort():[];
}

export function verifyLocalDelta(git,repo,previous,next,files){
  const actual=changeFiles(git,repo,previous,next);
  if(!localRelease(actual)||!localRelease(files)||JSON.stringify([...files].sort())!==JSON.stringify(actual))
    throw Error('connectivity-scope-drift');
}
