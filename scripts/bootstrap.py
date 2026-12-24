#!/usr/bin/env python3
"""Verificar pacote local, restaurar somente arquivos ausentes de um ZIP consolidado conhecido."""
import argparse, hashlib, json, sys, zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
INDEX='roadmap/PACKAGE_FILES.json'
def digest(data):return hashlib.sha256(data).hexdigest()
def index(root):return json.loads((root/INDEX).read_text())['files']
def location(root,rel):
    p=root/rel
    if not p.resolve().is_relative_to(root.resolve()) or any(x.is_symlink() for x in [p,*[a for a in p.parents if a != root and root in a.parents]]):raise ValueError(f'caminho inseguro: {rel}')
    return p
def inspect(root):
    missing=[];changed=[]
    for rel,h in index(root).items():
        p=location(root,rel)
        if not p.is_file():missing.append(rel)
        elif digest(p.read_bytes())!=h:changed.append(rel)
    return missing,changed
def check(root):
    missing,changed=inspect(root)
    for x in missing:print('AUSENTE:',x)
    for x in changed:print('DIVERGENTE (preservar):',x)
    if missing or changed:return 1
    print(f'OK: {len(index(root))} arquivos íntegros, incluindo skills visíveis.');return 0
def restore(root,zip_path):
    missing,changed=inspect(root); idx=index(root)
    # Verify every candidate before writing anything; only exact known relative names.
    with zipfile.ZipFile(zip_path) as z:
        prefix='ORBITA_GOAL_003_CONSOLIDADO/'
        if z.read(prefix+INDEX)!=(root/INDEX).read_bytes():raise ValueError('índice do ZIP não coincide com o pacote local')
        data={}
        for rel in missing:
            name=prefix+rel
            if z.namelist().count(name)!=1:raise ValueError(f'entrada ausente/duplicada no ZIP: {rel}')
            content=z.read(name)
            if digest(content)!=idx[rel]:raise ValueError(f'hash divergente no ZIP: {rel}')
            data[rel]=content
    for rel,content in data.items():
        p=location(root,rel);p.parent.mkdir(parents=True,exist_ok=True)
        with p.open('xb') as f:f.write(content)
        print('RESTAURADO:',rel)
    return check(root)
def main():
    p=argparse.ArgumentParser(description=__doc__);s=p.add_subparsers(dest='cmd',required=True)
    s.add_parser('check');a=s.add_parser('restore');a.add_argument('--zip',type=Path,required=True)
    args=p.parse_args()
    try:return check(ROOT) if args.cmd=='check' else restore(ROOT,args.zip)
    except (OSError,ValueError,KeyError,zipfile.BadZipFile) as e:print('PARAR —',e,file=sys.stderr);return 2
if __name__=='__main__':sys.exit(main())
