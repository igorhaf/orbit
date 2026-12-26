const code = /\.[cm]?[jt]sx?$/i;
const sensitive = /(?:^|\/)(?:\.git|node_modules|\.next[^/]*|dist|data|backups?|sessions?|\.env(?:\.[^/]*)?|\.orbit\/(?:local|cache|sessions)|credentials?|secrets?)(?:\/|$)|\.(?:pem|key|p12|pfx|enc)$/i;
const documentation = /(?:\.md$|^Data Doc\/|^docs\/)/i;

/** Compare exact Git trees without consulting the mutable checkout or invoking diff drivers. */
export function executionTreeDiff(git,baseline,tree,allowPath) {
  const entries=git('diff-tree','-r','--raw','--no-renames','--no-abbrev','--no-ext-diff','-z',baseline,tree)
    .split('\0');
  entries.pop();
  const changes=[];
  let excluded=0;
  for(let index=0;index<entries.length;index+=2){
    const [metadata,path]=entries.slice(index,index+2);
    const match=/^:(\d{6}) (\d{6}) ([0-9a-f]+) ([0-9a-f]+) ([ADMT])$/.exec(metadata);
    if(!match||!path)throw new Error('Invalid Git tree diff');
    if(sensitive.test(path)||!allowPath(path)){
      excluded++;
      continue;
    }
    const [,beforeMode,afterMode,before,after,status]=match;
    const category=path.startsWith('Data Doc/')||documentation.test(path)?'documentation':
      path.includes('/migrations/')?'migration':path.includes('/projections/')?'projection':
      /(?:test|spec)\.[cm]?[jt]sx?$/i.test(path)?'test':
      /\.(?:json|ya?ml|sql|toml)$/i.test(path)?'contract-or-configuration':code.test(path)?'code':'other';
    changes.push({path,category,status,before,after,beforeMode,afterMode});
  }
  return {changes,excluded,changed:changes.length+excluded>0};
}
