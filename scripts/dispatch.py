#!/usr/bin/env python3
"""Fluxo de despacho offline. Escreve somente despachos/roteiros em Data Doc; não chama modelo nem executa Goals."""
import argparse, hashlib, json, os, sys, tempfile
from pathlib import Path
import roadmap as R
import bootstrap as B
DNAME='DESPACHO_ATUAL.json'
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest() if p.is_file() else None
def snapshot(path):
    return hashlib.sha256(json.dumps({i:sha(R.checkpoint_file(path,i)) for i in R.G},sort_keys=True).encode()).hexdigest()
def manifest_hash():return sha(R.ROOT/'roadmap/manifest.json')
def atomic(path,content):
    path.parent.mkdir(parents=True,exist_ok=True)
    if path.is_symlink():raise ValueError(f'recusado link simbólico: {path}')
    fd,tmp=tempfile.mkstemp(dir=path.parent,prefix='.dispatch-')
    try:
        with os.fdopen(fd,'w',encoding='utf-8') as f:f.write(content)
        os.replace(tmp,path)
    finally:
        if os.path.exists(tmp):os.unlink(tmp)
def store(path,d):atomic(path/DNAME,json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def get(path):
    p=path/DNAME
    return json.loads(p.read_text()) if p.exists() else None
def states(path):
    for source,archive in R.M['archive_paths'].items():
        if any(path.resolve().is_relative_to(R.ROOT/base) for base in (source,str(Path(archive).parents[1]))):
            raise ValueError('pasta histórica reservada. Usar '+R.M['policy']['checkpoint_path'])
    st,err=R.load(path);err+=R.contradictions(st)
    if err:raise ValueError('; '.join(err))
    return st
def ticket(d):
    data={k:d[k] for k in ('revision','goal','model_id','effort','speed','contract_sha256','manifest_sha256','checkpoint_set_sha256')}
    return hashlib.sha256(json.dumps(data,sort_keys=True).encode()).hexdigest()
# Operator override scoped to the current checkout, manifest and checkpoint directory.
# Removing the file immediately withdraws pre-approval for pending tickets.
CONTINUOUS=R.ROOT/'.orbit/local/goal003-sol-high.json'
SOL={'model':'GPT-6.2 Sol','model_id':'gpt-6.2-sol','effort':'High','speed':'Standard'}
ASTRA_HIGH={'model':R.M['rates']['Astra']['model'],'model_id':R.M['rates']['Astra']['cli'],'effort':'High','speed':'Standard'}
def continuous(path):
    if not R.consolidated(path) or not CONTINUOUS.is_file():return False
    if CONTINUOUS.is_symlink() or json.loads(CONTINUOUS.read_text())!={**SOL,'manifest':manifest_hash()}:
        raise ValueError('preferência local divergente; voltar ao modo manual ou renovar a seleção')
    return True

def preference(path,mode):
    if not R.consolidated(path):raise ValueError('preferência exclusiva do despacho consolidado')
    if mode=='manual':
        CONTINUOUS.unlink(missing_ok=True)
    elif mode=='sol-high':
        atomic(CONTINUOUS,json.dumps({**SOL,'manifest':manifest_hash()},ensure_ascii=False)+'\n')
    d=get(path)
    if mode!='show' and d and d.get('status')=='aguardando_autorizacao':
        choose(path,d['goal'],d.get('completed_goal'),d.get('escalated',False))
    print('Modo local:', 'Sol High Standard contínuo' if continuous(path) else 'manual')

def configuration(g,escalated=False):
    if not escalated:return {k:g[k] for k in ('model','model_id','effort','speed')}
    model,effort=[x.strip() for x in g['fallback'].split(' / ',1)]
    rate=next((r for r in R.M['rates'].values() if r['model']==model),None)
    if not rate:raise ValueError('fallback não encontrado no catálogo autorizado')
    return {'model':model,'model_id':rate['cli'],'effort':effort,'speed':g['speed']}
def choose(path,retry=None,completed=None,escalated=False,astra_high=False):
    if astra_high and (not retry or escalated or continuous(path)):
        raise ValueError('Astra High requer modo manual e --retry ID sem --escalate')
    st=states(path)
    if retry:
        if R.consolidated(path) and retry in R.M['carry_forward']:
            raise ValueError(f'{retry}: contrato arquivado, revisar conciliação')
        if not R.ready(R.G[retry],st):raise ValueError(f'{retry}: dependências não atendidas')
        gid=retry
    else:gid=R.next_goal(path,st)
    if gid and gid!='B00' and R.validation()!=0:raise ValueError('estrutura do pacote inválida; reparar e revalidar antes de avançar')
    if gid:
        g=R.G[gid]
        d={'revision':R.M['revision'],'status':'aguardando_autorizacao','goal':gid,'title':g['title'],'file':g['file'],'model':g['model'],'model_id':g['model_id'],'effort':g['effort'],'speed':g['speed'],'contract_sha256':R.digest(g),'manifest_sha256':manifest_hash(),'checkpoint_set_sha256':snapshot(path),'checkpoint_before':sha(path/f'{gid}_CHECKPOINT.json'),'completed_goal':completed,'resume_instruction':'Selecione o modelo/versão/esforço indicados e despause ou envie continuar. O operador atesta a seleção se não houver metadados confiáveis.'}
        d.update(configuration(g,escalated));d['escalated']=escalated
        if astra_high:
            d.update(ASTRA_HIGH,astra_high=True)
        elif not escalated and continuous(path):
            d.update(SOL,continuous=True,resume_instruction='Operador autorizou continuidade em Sol High Standard. Validar o ticket e usar resume --confirmation continuo. Para desfazer, executar mode manual.')
        d['ticket']=ticket(d)
    else:
        d={'revision':R.M['revision'],'status':'concluido_declarado' if all(v in R.GOOD for v in st.values()) else 'bloqueado_sem_elegivel','goal':None,'completed_goal':completed,'pending':{x:v for x,v in st.items() if v not in R.GOOD}}
    store(path,d);return d
def display(path,d):
    if d.get('completed_goal'):
        f=path/(d['completed_goal']+'_COMO_TESTAR.md')
        print(f"Como testar/checkpoint: {f}")
        if f.is_file():
            c=json.loads((path/(d['completed_goal']+'_CHECKPOINT.json')).read_text())
            v=c['verification'][0]
            print(f"Checagem principal: {v['location']} — {v['steps'][0]}\nEsperado: {v['expected']} | Observado: {v['observed']}")
    if d.get('goal'):
        if d.get('continuous'):
            print(f"Despacho contínuo — {d['goal']} · {d['file']} · {d['model_id']} High Standard · {d['ticket']}")
            return
        print(f"PARADA — {d['goal']}: {d['title']}\nModelo/versão: {d['model']} ({d['model_id']}) | {d['effort']} | {d['speed']}\nArquivo: {d['file']}\nTicket: {d['ticket']}\n{d['resume_instruction']}\nNão iniciar próximo Goal automaticamente.")
    else:print(f"PARADA — {d['status']}. Pendências: {d.get('pending',{})}. Não presumir conclusão operacional.")
def validate_pending(path,d):
    if not d or d.get('status')!='aguardando_autorizacao':raise ValueError('nenhum despacho pendente de autorização')
    g=R.G[d['goal']]
    if d.get('revision')!=R.M['revision'] or d.get('manifest_sha256')!=manifest_hash() or d.get('contract_sha256')!=R.digest(g) or d.get('checkpoint_set_sha256')!=snapshot(path) or d.get('ticket')!=ticket(d):raise ValueError('despacho obsoleto; consultar status e solicitar refresh explícito')
    fixed=continuous(path) and not d.get('escalated')
    if bool(d.get('continuous'))!=fixed:raise ValueError('modo alterado; atualizar despacho')
    if d.get('astra_high'):
        if fixed or d.get('escalated'):raise ValueError('seleções incompatíveis')
        expected=ASTRA_HIGH
    else:
        expected=SOL if fixed else configuration(g,d.get('escalated',False))
    if d.get('file')!=g['file'] or any(d.get(k)!=v for k,v in expected.items()):raise ValueError('despacho adulterado ou divergente')
    if not R.ready(g,states(path)):raise ValueError('dependências inválidas')
def pause(path,retry=None,refresh=False,escalated=False,astra_high=False):
    if escalated and not retry:raise ValueError('escalonamento requer --retry ID autorizado')
    d=get(path)
    if d and d.get('status')=='em_execucao':raise ValueError('Goal ativo; concluir checkpoint/finish ou registrar bloqueio antes de novo despacho')
    if d and d.get('status')=='aguardando_autorizacao' and not (retry or refresh or astra_high):validate_pending(path,d);display(path,d);return
    display(path,choose(path,retry,d.get('completed_goal') if d else None,escalated,astra_high))
def resume(path,tid,confirmation,model_id=None,effort=None,speed=None):
    d=get(path);validate_pending(path,d)
    if confirmation=='continuo' and not d.get('continuous'):raise ValueError('continuidade sem autorização local')
    if tid!=d['ticket']:raise ValueError('ticket divergente')
    if confirmation=='metadados' and None in (model_id,effort,speed):raise ValueError('informar configuração realmente observada')
    for k,val in [('model_id',model_id),('effort',effort),('speed',speed)]:
        if val is not None and val!=d[k]:raise ValueError(f'{k} diferente do autorizado; selecionar configuração correta e parar')
    if d['goal']!='B00' and R.validation()!=0:raise ValueError('estrutura inválida')
    d['status']='em_execucao';d['approval']={'source':confirmation,'verified_by_script':False,'note':'Confirmação de seleção registrada; script não inspeciona runtime/modelo.'}
    store(path,d)
    print(f"DESPACHO AUTORIZADO: {d['goal']} — {d['file']}\nModelo autorizado: {d['model']} ({d['model_id']}) | {d['effort']} | {d['speed']}\nAbrir somente o Goal indicado; executar uma etapa. Confirmação: {confirmation}. Não é detecção automática.")
def render_check(path,gid,c):
    lines=[f'# {gid} — Como testar ou checar',f"Estado declarado: {c['status']}",f"Relatório: {c['report']}",'Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.']
    for i,v in enumerate(c['verification'],1):
        lines += ['',f"## {i}. {v['title']}",f"- Modo: {v['mode']}",f"- Local/comando/rota: {v['location']}",f"- Critérios: {', '.join(v['criteria'])}",'- Pré-condições:']
        lines+=['  - '+x for x in v['preconditions']]
        lines+=['','Passos:']+[f'{i}. {x}' for i,x in enumerate(v['steps'],1)]
        lines += [f"\n**Esperado:** {v['expected']}",f"**Observado:** {v['observed']}",f"**Estado:** {v['status']}",f"**Evidência:** {v['evidence']}"]
    if c['blockers']:
        lines+=['\n## Bloqueios / como retomar']+[f"- {b['cause']} — escopo {b['scope']}; retomar quando {b['resume_condition']}. Evidência: {b['evidence']}" for b in c['blockers']]
    atomic(path/f'{gid}_COMO_TESTAR.md','\n'.join(lines)+'\n')
def finish(path,gid):
    d=get(path)
    if d and d.get('status')!='em_execucao' and d.get('completed_goal')==gid:
        display(path,d);return
    if not d or d.get('status')!='em_execucao' or d.get('goal')!=gid:raise ValueError('Goal não foi autorizado neste despacho')
    if d.get('ticket')!=ticket(d) or d.get('manifest_sha256')!=manifest_hash() or d.get('contract_sha256')!=R.digest(R.G[gid]):raise ValueError('contrato ou despacho alterado durante execução')
    p=path/f'{gid}_CHECKPOINT.json'
    if sha(p) is None or sha(p)==d['checkpoint_before']:raise ValueError('checkpoint novo/atualizado obrigatório')
    st=states(path)
    if st[gid] not in R.REVIEWED:raise ValueError('Goal sem conclusão/impedimento documentado')
    if gid=='B00' and st[gid] in R.GOOD and (R.validation()!=0 or B.check(R.ROOT)!=0):raise ValueError('B00 não pode validar com pacote estruturalmente inválido')
    c=json.loads(p.read_text())
    if any(c.get(k)!=d[k] for k in ('model','model_id','effort','speed')):raise ValueError('checkpoint não corresponde ao modelo autorizado neste despacho')
    if d.get('continuous') and configuration(R.G[gid])!=SOL and (
        c.get('escalation_approved') is not True or not c.get('escalation_reason')):
        raise ValueError('registrar a decisão do operador pelo perfil fixo no checkpoint')
    render_check(path,gid,c)
    display(path,choose(path,completed=gid))
def main():
    p=argparse.ArgumentParser(description=__doc__);sub=p.add_subparsers(dest='cmd',required=True)
    mode=sub.add_parser('mode')
    mode.add_argument('setting',choices=('sol-high','manual','show'))
    mode.add_argument('--checkpoints',type=Path,required=True)
    for cmd in ('pause','resume','finish','show'):
        a=sub.add_parser(cmd);a.add_argument('--checkpoints',type=Path,required=True)
        if cmd=='pause':a.add_argument('--retry',choices=R.G);a.add_argument('--refresh',action='store_true');a.add_argument('--escalate',action='store_true');a.add_argument('--astra-high',action='store_true',help='Seleção manual de Astra High somente para o ID de --retry')
        if cmd=='resume':
            a.add_argument('--ticket',required=True);a.add_argument('--confirmation',choices=('operador','metadados','continuo'),required=True)
            a.add_argument('--model-id');a.add_argument('--effort');a.add_argument('--speed')
        if cmd=='finish':a.add_argument('--goal',required=True,choices=R.G)
    a=p.parse_args()
    try:
        if a.cmd=='mode':preference(a.checkpoints,a.setting)
        elif a.cmd=='pause':pause(a.checkpoints,a.retry,a.refresh,a.escalate,a.astra_high)
        elif a.cmd=='resume':resume(a.checkpoints,a.ticket,a.confirmation,a.model_id,a.effort,a.speed)
        elif a.cmd=='finish':finish(a.checkpoints,a.goal)
        else:
            d=get(a.checkpoints)
            if not d:raise ValueError('nenhum despacho; executar pause')
            if d.get('status')=='aguardando_autorizacao':validate_pending(a.checkpoints,d)
            display(a.checkpoints,d)
        return 0
    except (ValueError,KeyError,OSError,TypeError) as e:print(f'PARAR — {e}',file=sys.stderr);return 2
if __name__=='__main__':sys.exit(main())
