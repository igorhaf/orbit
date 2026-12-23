#!/usr/bin/env python3
"""Consulta determinística offline. Nunca executa Goals, altera Git/modelo ou confirma operação real."""
import argparse, hashlib, json, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
M = json.loads((ROOT/'roadmap/manifest.json').read_text(encoding='utf-8'))
G = {r['id']: r for r in M['goals']}
GOOD = {'validado','reutilizado_validado'}
REVIEWED = GOOD | {'parcial','bloqueado'}
IDS = set(G)
def digest(g): return hashlib.sha256((ROOT/g['file']).read_bytes()).hexdigest()
def validation():
    errors=[]; seen=set(); order=list(G); testset=set()
    expected=['B00']+[f'P{i:02}' for i in range(1,17)]+[f'G{i:02}' for i in range(1,36)]
    if order!=expected or len(M['goals'])!=len(order): errors.append('IDs/ordem inválidos')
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
        p=path/f'{gid}_CHECKPOINT.json'
        if not p.exists(): states[gid]='nao_iniciado';continue
        try:
            c=json.loads(p.read_text(encoding='utf-8'))
            required={'goal','status','model','effort','baseline','report','evidence','tests','files','blockers','next','revision','contract_sha256','input_fingerprint','verification','model_id','speed'}
            if not isinstance(c,dict) or not required<=set(c) or c['goal']!=gid or c['next']!=g['next'] or c['revision']!=M['revision'] or c['contract_sha256']!=digest(g):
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
def status(path,retry=None,only_status=False):
    states,errors=load(path); errors+=contradictions(states)
    if errors: print('PARAR — checkpoint inconsistente:\n'+'\n'.join(errors),file=sys.stderr);return 2
    if only_status:
        for gid,g in G.items():
            st=states[gid]
            print(f'{gid}: {st}'+(' (elegível)' if st=='nao_iniciado' and ready(g,states) else ' (aguarda dependências)' if st=='nao_iniciado' else ''))
        return 0
    if retry:
        if not ready(G[retry],states): print(f'PARAR — {retry} ainda aguarda dependências.',file=sys.stderr);return 2
        print(f'Retomada explícita de {retry}: verificar invalidações e dependentes antes de gravar.');describe(G[retry]);return 0
    for gid,g in G.items():
        if states[gid]=='nao_iniciado' and ready(g,states):
            unresolved=[x for x in G if states[x] in {'parcial','bloqueado'}]
            if unresolved: print('Pendências preservadas (respeitar escopo/autorizações): '+', '.join(unresolved))
            describe(g);return 0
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
    a=sub.add_parser('show');a.add_argument('goal',choices=G)
    a=sub.add_parser('cost');a.add_argument('goal',choices=G)
    for k in M['reference_mix']:a.add_argument('--'+k,type=nonnegative,required=True)
    args=p.parse_args()
    if args.cmd=='validate':return validation()
    if args.cmd=='next':return status(args.checkpoints,args.retry)
    if args.cmd=='status':return status(args.checkpoints,only_status=True)
    if args.cmd=='show':describe(G[args.goal]);return 0
    if args.cmd=='cost':
        g=G[args.goal];tar=M['rates'][g['family']]
        credit=sum(getattr(args,k)*tar[k] for k in M['reference_mix'])/1e6
        print(f'{g["id"]} {g["model"]} / {g["effort"]} — {credit:.6f} créditos estimados pela referência Standard de 21/12.')
        print('Não é previsão da cota incluída; usar contagens observadas e confirmar tarifas atuais.');return 0
if __name__=='__main__':sys.exit(main())
