#!/usr/bin/env python3
"""Consulta determinística offline. Nunca executa Goals, altera Git/modelo ou confirma operação real."""
import argparse, hashlib, json, re, subprocess, sys
from functools import lru_cache
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
M = json.loads((ROOT/'roadmap/manifest.json').read_text(encoding='utf-8'))
G = {r['id']: r for r in M['goals']}
GOOD = {'validado','reutilizado_validado'}
REVIEWED = GOOD | {'parcial','bloqueado'}
IDS = set(G)
# Read historical checkpoint citations only. Never substitute an archived
# contract for a live one, or fall back when a working copy was modified.
@lru_cache(maxsize=1)
def _archive_tree():
    marker=ROOT/'control/knowledge-history.json'
    if not marker.is_file(): return None, set()
    cutover=json.loads(marker.read_bytes())
    commit=cutover['commit']
    if not re.fullmatch('[a-f0-9]{40}',commit): raise ValueError('Revisão histórica inválida')
    return commit,set(cutover['historicalPaths'])

def archived_revision(path):
    if path.exists() or path.is_symlink(): return None
    absolute=path.absolute()
    if not absolute.is_relative_to(ROOT) or absolute.resolve()!=absolute: return None
    rel=absolute.relative_to(ROOT).as_posix()
    commit,names=_archive_tree()
    if rel in names or re.fullmatch(r'Data Doc/Knowledge Records/[a-z0-9_-]+/[a-z0-9_-]+/[a-f0-9]{64}\.json',rel):
        result=subprocess.run(['git','--no-replace-objects','cat-file','-e',commit+':'+rel],cwd=ROOT,stderr=subprocess.DEVNULL)
        if result.returncode==0: return commit
    return None

def evidence_bytes(path):
    commit=archived_revision(path)
    if commit:
        rel=path.absolute().relative_to(ROOT).as_posix()
        return subprocess.check_output(['git','--no-replace-objects','show',commit+':'+rel],cwd=ROOT)
    return path.read_bytes()

def evidence_exists(path):
    return path.is_file() or bool(archived_revision(path))

def digest(g): return hashlib.sha256((ROOT/g['file']).read_bytes()).hexdigest()
def consolidated(path):
    return path.resolve()==(ROOT/M['policy']['checkpoint_path']).resolve()

def historical(path,gid):
    if not consolidated(path): return None
    if gid in M['carry_forward']: return M['carry_forward'][gid]
    if not (path/f'{gid}_CHECKPOINT.json').exists(): return M['prior_partial'].get(gid)
    return None

def checkpoint_file(path,gid):
    item=historical(path,gid)
    return ROOT/item['receipt'] if item else path/f'{gid}_CHECKPOINT.json'

def next_goal(path,states):
    if not consolidated(path):
        return next((i for i,g in G.items() if states[i]=='nao_iniciado' and ready(g,states)),None)
    for gid in M['pending_order']:
        pending=states[gid]=='nao_iniciado' or historical(path,gid) is not None
        if pending and ready(G[gid],states):
            return gid
    return None

def validation():
    errors=[]; seen=set(); order=list(G); testset=set()
    expected=['B00']+[f'P{i:02}' for i in range(1,17)]+[f'G{i:02}' for i in range(1,36)]
    if order!=expected or len(M['goals'])!=len(order): errors.append('IDs/ordem inválidos')
    pending=M['pending_order']
    if len(pending)!=len(set(pending)) or set(pending)!=IDS-set(M['carry_forward']):
        errors.append('Fila consolidada incompatível com o histórico')
    if {G[i]['file'] for i in pending if i in G}!={str(f.relative_to(ROOT)) for f in (ROOT/'goals').iterdir()}:
        errors.append('Contratos ativos divergentes da pasta goals')
    ledger=json.loads((ROOT/'roadmap/CONCILIACAO.json').read_text())['goals']
    if [r['id'] for r in ledger]!=order:
        errors.append('Conciliação divergente do manifesto')
    for row in ledger:
        gid=row['id']
        if gid not in G: continue
        g=G[gid]
        if row['active']!=(gid in pending) or row['file']!=g['file'] or row['tests']!=g['tests']:
            errors.append(f'{gid}: critérios ou arquivo divergentes da conciliação')
        if row['active'] and (ROOT/g['file']).is_file() and digest(g)!=row['contract_sha256']:
            errors.append(f'{gid}: contrato alterado, atualizar conciliação e índice')
    for i,(gid,g) in enumerate(G.items()):
        if not set(g['dependencies']+g['review_dependencies'])<=seen: errors.append(f'Dependência não anterior: {gid}')
        for path in [g['file'],g['profile'],*g['skills']]:
            if not (ROOT/path).is_file(): errors.append(f'Arquivo ausente: {path}')
        n=order[i+1] if i+1<len(order) else None
        if g['next']!=n or g['stop'] is not True: errors.append(f'Parada inválida: {gid}')
        if g['next_target']!=({k:G[n][k] for k in ('id','model','model_id','effort','speed','file')} if n else None): errors.append(f'Alvo nominal inválido {gid}')
        if g.get('handoff')!='direct_verified_manual_resume': errors.append(f'Handoff inválido {gid}')
        if g['model']!=M['rates'][g['family']]['model'] or g['model_id']!=M['rates'][g['family']]['cli']: errors.append(f'Modelo inválido {gid}')
        if len(g['tests'])!=len(set(g['tests'])): errors.append(f'Critérios duplicados {gid}')
        seen.add(gid); testset.update(g['tests'])
    expected_tests={f'B{i:02}' for i in range(1,4)}|{f'T{i:02}' for i in range(1,49)}|{f'U{i:02}' for i in range(1,15)}|{f'N{i:02}' for i in range(1,23)}|{f'R{i:02}' for i in range(1,25)}
    matrix=(ROOT/'roadmap/MATRIZ_ACEITE.md').read_text(encoding='utf-8')
    rows=re.findall(r'^\| ([BTUNR]\d\d) \|',matrix,re.M)
    if testset!=expected_tests or set(rows)!=expected_tests or len(rows)!=len(expected_tests) or M['test_count']!=len(expected_tests): errors.append('Matriz/cobertura inválida')
    if errors: print('\n'.join(errors),file=sys.stderr);return 1
    print(f'OK: {len(G)} etapas, {len(testset)} critérios, dependências acíclicas, skills, perfis e paradas. Não valida o produto.');return 0
def describe(g):
    print(f"PARADA: {g['id']} — {g['title']}\nModelo: {g['model']} ({g['model_id']}) | Esforço: {g['effort']} | Standard\nArquivo: {g['file']}\nPerfil: {g['profile']}\nSHA256 do contrato: {digest(g)}\nEscalonamento sob aprovação: {g['fallback']}")
    print("Dependências fortes: "+(", ".join(g['dependencies']) or "nenhuma"))
    print("Dependências de revisão: "+(", ".join(g['review_dependencies']) or "nenhuma"))
    print("Skills: "+", ".join(g["skills"]))
    print("Após execução: dispatch.py finish gera roteiro e próximo modelo; PARAR para retomada direta.")
def load(path):
    states={}; errors=[]
    for gid,g in G.items():
        item=historical(path,gid)
        p=checkpoint_file(path,gid)
        if item and gid in M['carry_forward'] and (path/f'{gid}_CHECKPOINT.json').exists():
            errors.append(f'{gid}: checkpoint duplicado sobre histórico validado')
        if not item and not p.exists(): states[gid]='nao_iniciado';continue
        try:
            c=json.loads(p.read_text(encoding='utf-8'))
            if not isinstance(c,dict):
                raise ValueError('formato de checkpoint inválido')
            revision=M['revision']
            contract=digest(g)
            if item:
                if hashlib.sha256(p.read_bytes()).hexdigest()!=item['sha256'] or c.get('status')!=item['status']:
                    raise ValueError('recibo histórico divergente')
                revision=item['revision']
                if 'contract' in item:
                    contract=digest({'file':item['contract']})
            required={'goal','status','model','effort','baseline','report','evidence','tests','files','blockers','next','revision','contract_sha256','input_fingerprint','verification','model_id','speed'}
            if not required<=set(c) or c['goal']!=gid or c['next']!=g['next'] or c['revision']!=revision or c['contract_sha256']!=contract:
                raise ValueError('identidade/versão/contrato incompatível; revalidar, não copiar checkpoint V1/V2/V3')
            st=c['status']
            if st not in REVIEWED|{'nao_iniciado'}: raise ValueError('status desconhecido')
            if st=='nao_iniciado': states[gid]=st;continue
            if not all(isinstance(c[k],list) for k in ('baseline','evidence','tests','files','blockers')) or not c['baseline'] or not c['evidence'] or not c['report'] or not c['input_fingerprint']: raise ValueError('referências insuficientes')
            if (c['model'],c['model_id'],c['effort'],c['speed'])!=(g['model'],g['model_id'],g['effort'],g['speed']) and (c.get('escalation_approved') is not True or not c.get('escalation_reason')): raise ValueError('modelo divergente sem escalonamento aprovado')
            if c['speed']!=g['speed']: raise ValueError('velocidade divergente')
            checks=c['verification']
            if not isinstance(checks,list) or not checks: raise ValueError('roteiro de checagem obrigatório')
            covered=set()
            for v in checks:
                if not isinstance(v,dict) or not all(isinstance(v.get(k),str) and v[k].strip() for k in ('title','location','expected','observed','evidence')): raise ValueError('roteiro sem localização ou resultados')
                if v.get('mode') not in {'cli','api','ui','document','fixture'} or v.get('status') not in {'pass','fail','blocked','not_run'}: raise ValueError('modo/status de roteiro inválido')
                if gid.startswith('P') and v['mode']=='ui': raise ValueError('inspeção visual manual proibida na trilha P')
                for k in ('preconditions','steps','criteria'):
                    if not isinstance(v.get(k),list) or not v[k] or not all(isinstance(i,str) and i.strip() for i in v[k]): raise ValueError(f'roteiro sem {k}')
                if not set(v['criteria'])<=set(g['tests']): raise ValueError('critério de roteiro desconhecido')
                covered.update(v['criteria'])
            if not set(g['tests'])<=covered: raise ValueError('roteiro de checagem não cobre todos os critérios')
            checked={t.get('id'):t for t in c['tests'] if isinstance(t,dict)}
            if not set(g['tests'])<=set(checked) or len(checked)!=len(c['tests']): raise ValueError('critérios ausentes/duplicados')
            for x in g['tests']:
                t=checked[x]; ts=t.get('status')
                if ts not in {'pass','fail','blocked','deferred_to_owner','not_applicable'} or not t.get('evidence'): raise ValueError(f'{x}: estado/evidência inválida')
                if ts=='not_applicable' and not t.get('reason'): raise ValueError(f'{x}: ausência de justificativa de aplicabilidade')
                if ts=='deferred_to_owner':
                    owner=t.get('owner')
                    if gid=='B00' or gid.startswith('P') or gid in {'G33','G34','G35'} or owner not in G or list(G).index(owner)<=list(G).index(gid) or x not in G[owner]['tests']: raise ValueError(f'{x}: adiamento inválido')
                if st in GOOD and ts in {'fail','blocked'}: raise ValueError(f'{x}: teste não validado')
                if st in GOOD and x=='R05' and (ts!='pass' or t.get('type')!='real'): raise ValueError('R05 exige prova assistida aplicável, não simples ausência de acesso')
            if st in GOOD and c['blockers']: raise ValueError('contradição: validado com bloqueios')
            if st in {'parcial','bloqueado'}:
                if not c['blockers'] or not all(isinstance(b,dict) and all(b.get(k) for k in ('cause','scope','resume_condition','kind','evidence')) and b['kind'] in {'external','local','dependency','authorization'} for b in c['blockers']): raise ValueError('bloqueio sem causa/escopo/condição/tipo/evidência')
            states[gid]=st
        except (ValueError,KeyError,OSError,TypeError) as e:
            errors.append(f'{gid}: {e}');states[gid]='inconsistente'
    if consolidated(path):
        for target,deps in M['historical_review'].items():
            for gid,refs in deps.items():
                if target not in G or gid not in G[target]['review_dependencies']:
                    errors.append(f'{target}: vínculo histórico de {gid} inválido')
                elif states[gid] not in GOOD and any(not (ROOT/p).is_file() or digest({'file':p})!=h for p,h in refs.items()):
                    errors.append(f'{target}: revisão histórica de {gid} divergente')
    return states,errors
def blocked_ancestor(gid,states):
    pending=[gid]; seen=set()
    while pending:
        current=pending.pop()
        if current in seen: continue
        seen.add(current)
        if states[current] in {'parcial','bloqueado'}: return True
        if states[current] not in GOOD:
            pending.extend(G[current]['dependencies']+G[current]['review_dependencies'])
    return False
def review_ready(gid,states):
    return states[gid] in REVIEWED or (states[gid]=='nao_iniciado' and blocked_ancestor(gid,states))
def ready(g,states):
    if g['id']!='B00' and states['B00'] not in GOOD: return False
    return all(states[d] in GOOD for d in g['dependencies']) and all(review_ready(d,states) for d in g['review_dependencies'])
def contradictions(states):
    result=[]
    for gid,g in G.items():
        if states[gid] in GOOD:
            if gid!='B00' and states['B00'] not in GOOD: result.append(f'{gid}: B00 não validado')
            if any(states[d] not in GOOD for d in g['dependencies']): result.append(f'{gid}: dependência forte não validada; rever checkpoint')
            if gid in {'P15','P16','G33','G34','G35'} and any(states[d] not in GOOD for d in g['review_dependencies']): result.append(f'{gid}: conclusão indevida com revisão parcial')
    if states['G35'] in GOOD and any(states[x] not in GOOD for x in G if x!='G35'): result.append('G35: programa incompleto')
    return result
def _git(args):
    p=subprocess.run(['git','-C',str(ROOT),*args],text=True,capture_output=True)
    if p.returncode: raise ValueError(p.stderr.strip() or f'git {args[0]} failed')
    return p.stdout
def _repo_path(reference):
    raw=Path(reference)
    if raw.is_relative_to(ROOT): raw=raw.relative_to(ROOT)
    for source,archive in M['archive_paths'].items():
        if raw.is_relative_to(source):
            raw=Path(archive)/raw.relative_to(source)
    candidate=raw if raw.is_absolute() else ROOT/raw
    resolved=candidate.resolve(strict=False)
    try: relative=resolved.relative_to(ROOT.resolve()).as_posix()
    except ValueError: return None, 'outside-repository'
    if candidate.is_symlink(): return relative, 'symlink'
    return relative, None
def _path_candidates(value):
    if not isinstance(value,str): return []
    patterns=(r'(?<![\w.-])Data Doc/Knowledge Records/[^\s,;)|]+',
              r'(?<![\w.-])Data Doc/[^\s,;)|]+',
              r'(?<![\w.-])(?:tools|scripts|packages|workspace|forge|products|skills|goals|roadmap|docs|tests|referencias)/[^\s,;)|]+',
              r'(?<![\w./-])/[A-Za-z0-9_./-]+',
              r'(?<![\w./-])[A-Za-z0-9_.-]+\.(?:json|md|mjs|js|ts|tsx|yaml|yml|log)(?![\w.-])')
    found=[]
    for pattern in patterns:
        for match in re.findall(pattern,value):
            candidate=match.strip('`<>[](){}\"\'.,:')
            if candidate and candidate not in found: found.append(candidate)
    paths=[x for x in found if '/' in x]
    paths=[x for x in paths if not any(other.startswith(x+' ') for other in paths)]
    basenames={Path(p).name for p in paths}
    return sorted(set(paths)|{x for x in found if '/' not in x and x not in basenames})
def _checkpoint_references(checkpoint,checkpoint_dir):
    raw=[]
    raw.extend(checkpoint.get('evidence',[]) if isinstance(checkpoint.get('evidence'),list) else [])
    raw.extend(checkpoint.get('files',[]) if isinstance(checkpoint.get('files'),list) else [])
    if isinstance(checkpoint.get('report'),str): raw.append(checkpoint['report'])
    for group in ('tests','verification','blockers'):
        for item in checkpoint.get(group,[]) if isinstance(checkpoint.get(group),list) else []:
            if isinstance(item,dict) and isinstance(item.get('evidence'),str): raw.append(item['evidence'])
    refs=set()
    for item in raw:
        for candidate in _path_candidates(item):
            if '/' not in candidate:
                local=ROOT/candidate
                checkpoint_local=Path(checkpoint_dir)/candidate
                if evidence_exists(local): candidate=local.relative_to(ROOT).as_posix()
                elif evidence_exists(checkpoint_local): candidate=checkpoint_local.resolve().relative_to(ROOT.resolve()).as_posix()
                else: continue
            refs.add(candidate)
    return sorted(refs)
def _hash_delta(current,previous,key):
    before={x[key]:x.get('sha256') for x in previous if isinstance(x,dict) and isinstance(x.get(key),str)}
    after={x[key]:x.get('sha256') for x in current if isinstance(x,dict) and isinstance(x.get(key),str)}
    return {'added':sorted(set(after)-set(before)),
            'changed':sorted(p for p in set(after)&set(before) if after[p]!=before[p]),
            'reused':sorted(p for p in set(after)&set(before) if after[p]==before[p]),
            'removed':sorted(set(before)-set(after))}
def evidence_delta(current,previous):
    return _hash_delta(current,previous,'path')
def path_delta(current,previous):
    before=set(previous);after=set(current)
    return {'added':sorted(after-before),'retained':sorted(after&before),'removed':sorted(before-after)}
def build_inventory(checkpoint_dir,baseline_ref='HEAD',previous=None):
    baseline=_git(['rev-parse','--verify',baseline_ref+'^{commit}']).strip()
    head=_git(['rev-parse','HEAD']).strip()
    branch=_git(['branch','--show-current']).strip() or None
    changed=[p for p in _git(['diff','--name-only',baseline,'--']).splitlines() if p]
    untracked=[p for p in _git(['ls-files','--others','--exclude-standard']).splitlines() if p]
    states,errors=load(Path(checkpoint_dir));errors+=contradictions(states)
    checkpoints=[];ref_map={}
    for gid in G:
        path=checkpoint_file(Path(checkpoint_dir),gid)
        if not path.is_file(): continue
        try: checkpoint=json.loads(path.read_text(encoding='utf-8'))
        except (OSError,json.JSONDecodeError): continue
        checkpoint_path=path.resolve(strict=False)
        try: cp_rel=checkpoint_path.relative_to(ROOT.resolve()).as_posix()
        except ValueError: cp_rel=f'{gid}_CHECKPOINT.json'
        checkpoints.append({'goal':gid,'status':states[gid],'path':cp_rel,
                            'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),
                            'bytes':path.stat().st_size})
        for ref in _checkpoint_references(checkpoint,path.parent):
            rel,problem=_repo_path(ref)
            key=rel if rel is not None else f'external:{Path(ref).name}'
            target=ROOT/rel if rel is not None else None
            if problem or target is None or not evidence_exists(target):
                row={'path':key,'sha256':None,'bytes':None,'status':problem or 'missing'}
            else:
                data=evidence_bytes(target)
                row={'path':key,'sha256':hashlib.sha256(data).hexdigest(),
                     'bytes':len(data),'status':'present'}
                if not target.is_file(): row['archivedCommit']=archived_revision(target)
            ref_map[key]=row
    references=[ref_map[k] for k in sorted(ref_map)]
    summary={state:sum(1 for value in states.values() if value==state)
             for state in sorted(set(states.values()))}
    previous_refs=previous.get('evidenceReferences',[]) if isinstance(previous,dict) else []
    previous_checkpoints=previous.get('checkpoints',[]) if isinstance(previous,dict) else []
    missing=sum(1 for r in references if r['status']!='present')
    status='invalid' if errors else 'partial' if missing else 'ok'
    result={'schemaVersion':1,'schema':'orbit-checkpoint-inventory/1','status':status,
            'repository':'.','branch':branch,'baselineRef':baseline_ref,'baselineCommit':baseline,
            'head':head,'changedPaths':changed,'untrackedPaths':untracked,
            'checkpointSummary':summary,'checkpoints':checkpoints,
            'evidenceReferences':references,'missingEvidenceReferences':missing,
            'evidenceDelta':evidence_delta(references,previous_refs) if previous is not None else None,
            'checkpointDelta':_hash_delta(checkpoints,previous_checkpoints,'goal') if previous is not None else None,
            'worktreeDelta':path_delta(changed+untracked,(previous.get('changedPaths',[])+previous.get('untrackedPaths',[])) if isinstance(previous,dict) else []) if previous is not None else None,
            'errors':errors}
    result['inventoryFingerprint']=hashlib.sha256(json.dumps(result,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()
    return result
def inventory(path,baseline_ref='HEAD',previous_path=None):
    previous=None
    if previous_path:
        try: previous=json.loads(Path(previous_path).read_text(encoding='utf-8'))
        except (OSError,json.JSONDecodeError) as e:
            print(f'PARAR — previous inventory invalid: {e}',file=sys.stderr);return 2
        if previous.get('schema')!='orbit-checkpoint-inventory/1' or not isinstance(previous.get('evidenceReferences'),list):
            print('PARAR — previous inventory schema invalid',file=sys.stderr);return 2
    try: result=build_inventory(path,baseline_ref,previous)
    except (ValueError,OSError) as e:
        print(f'PARAR — inventory failed: {e}',file=sys.stderr);return 2
    print(json.dumps(result,ensure_ascii=False,indent=2))
    return 2 if result['status']=='invalid' else 1 if result['status']=='partial' else 0
def status(path,retry=None,only_status=False):
    states,errors=load(path); errors+=contradictions(states)
    if errors: print('PARAR — checkpoint inconsistente:\n'+'\n'.join(errors),file=sys.stderr);return 2
    if only_status:
        for gid,g in G.items():
            st=states[gid]
            print(f'{gid}: {st}'+(' (elegível)' if st=='nao_iniciado' and ready(g,states) else ' (aguarda dependências)' if st=='nao_iniciado' else ''))
        return 0
    if retry:
        if consolidated(path) and retry in M['carry_forward']:
            print(f'{retry}: contrato arquivado, revisar conciliação',file=sys.stderr)
            return 2
        if not ready(G[retry],states): print(f'PARAR — {retry} ainda aguarda dependências.',file=sys.stderr);return 2
        print(f'Retomada explícita de {retry}: verificar invalidações e dependentes antes de gravar.');describe(G[retry]);return 0
    gid=next_goal(path,states)
    if gid:
        unresolved=[x for x in G if states[x] in {'parcial','bloqueado'}]
        if unresolved: print('Pendências preservadas (respeitar escopo/autorizações): '+', '.join(unresolved))
        describe(G[gid]);return 0
    if all(v in GOOD for v in states.values()):
        print('Todos os checkpoints declarados validados. Verificar evidências reais, atualidade e GOAL 004 antes de fechar. PARAR.');return 0
    print('PARAR — programa parcial; nenhum Goal novo elegível. Reavaliar bloqueados com --retry ID após resolver condições.')
    print('Pendências: '+', '.join(f'{k}={v}' for k,v in states.items() if v not in GOOD));return 2
def nonnegative(a):
    n=int(a)
    if n<0: raise argparse.ArgumentTypeError('tokens devem ser não negativos')
    return n
def main():
    p=argparse.ArgumentParser(description=__doc__);sub=p.add_subparsers(dest='cmd',required=True)
    sub.add_parser('validate')
    a=sub.add_parser('next');a.add_argument('--checkpoints',type=Path,required=True);a.add_argument('--retry',choices=G)
    a=sub.add_parser('status');a.add_argument('--checkpoints',type=Path,required=True)
    a=sub.add_parser('inventory');a.add_argument('--checkpoints',type=Path,required=True);a.add_argument('--baseline',default='HEAD');a.add_argument('--previous',type=Path)
    a=sub.add_parser('show');a.add_argument('goal',choices=G)
    a=sub.add_parser('cost');a.add_argument('goal',choices=G)
    for k in M['reference_mix']:a.add_argument('--'+k,type=nonnegative,required=True)
    args=p.parse_args()
    if args.cmd=='validate':return validation()
    if args.cmd=='next':return status(args.checkpoints,args.retry)
    if args.cmd=='status':return status(args.checkpoints,only_status=True)
    if args.cmd=='inventory':return inventory(args.checkpoints,args.baseline,args.previous)
    if args.cmd=='show':describe(G[args.goal]);return 0
    if args.cmd=='cost':
        g=G[args.goal];tar=M['rates'][g['family']]
        credit=sum(getattr(args,k)*tar[k] for k in M['reference_mix'])/1e6
        print(f'{g["id"]} {g["model"]} / {g["effort"]} — {credit:.6f} créditos estimados pela referência Standard de 21/12.')
        print('Não é previsão da cota incluída; usar contagens observadas e confirmar tarifas atuais.');return 0
if __name__=='__main__':sys.exit(main())
