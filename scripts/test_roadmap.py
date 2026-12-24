"""Fixtures sintéticas para verificar o utilitário, jamais provas do produto."""
import json, subprocess, sys, tempfile, unittest, hashlib
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
import roadmap
CLI = Path(__file__).with_name('roadmap.py')
ROOT=CLI.parents[1];M=json.loads((ROOT/'roadmap/manifest.json').read_text());G={g['id']:g for g in M['goals']}
def run(*args):
    return subprocess.run([sys.executable,str(CLI),*map(str,args)],text=True,capture_output=True)
def put(path,gid,status='validado',**overrides):
    g=G[gid]; bad=status in {'parcial','bloqueado'}
    c={'goal':gid,'status':status,'revision':M['revision'],'contract_sha256':hashlib.sha256((ROOT/g['file']).read_bytes()).hexdigest(),
       'input_fingerprint':'fixture','model':g['model'],'effort':g['effort'],'baseline':[{'repository':'fixture','commit':'fixture','environment':'DEV'}],
       'report':'fixture','evidence':['fixture'],'tests':[{'id':t,'status':'blocked' if bad else 'pass','evidence':'fixture','type':'real' if t=='R05' and not bad else 'fixture'} for t in g['tests']],
       'files':[],'blockers':[{'cause':'fixture','scope':'fixture','resume_condition':'fixture','kind':'external','evidence':'fixture'}] if bad else [],
       'next':g['next'],'model_id':g['model_id'],'speed':g['speed'],'verification':[{'title':'fixture','mode':'cli','location':'fixture','preconditions':['fixture'],'steps':['fixture'],'expected':'fixture','observed':'fixture','status':'not_run' if bad else 'pass','evidence':'fixture','criteria':g['tests']}]}
    c.update(overrides);(path/f'{gid}_CHECKPOINT.json').write_text(json.dumps(c));return c
class TestRoadmap(unittest.TestCase):
    def test_status_terminates_with_shared_review_dependencies(self):
        with tempfile.TemporaryDirectory() as d:
            r=run('status','--checkpoints',d)
            self.assertEqual(r.returncode,0,r.stderr)
            self.assertIn('B00: nao_iniciado (elegível)',r.stdout)
            self.assertIn('G33: nao_iniciado (aguarda dependências)',r.stdout)
    def test_validate(self):
        r=run('validate');self.assertEqual(r.returncode,0,r.stderr);self.assertIn('111 critérios',r.stdout)
    def test_initial(self):
        with tempfile.TemporaryDirectory() as d:
            r=run('next','--checkpoints',d);self.assertEqual(r.returncode,0);self.assertIn('PARADA: B00',r.stdout);self.assertIn('GPT-6 Luna',r.stdout)
    def test_corruption_and_legacy(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d);(path/'P01_CHECKPOINT.json').write_text('{broken')
            self.assertEqual(run('next','--checkpoints',d).returncode,2)
            put(path,'P01',revision='2026-12-21')
            self.assertEqual(run('next','--checkpoints',d).returncode,2)
    def test_independent_while_blocked(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d);put(path,'B00');put(path,'P01');put(path,'P02');put(path,'P03','bloqueado')
            r=run('next','--checkpoints',d);self.assertEqual(r.returncode,0,r.stderr);self.assertIn('PARADA: P04',r.stdout)
            self.assertIn('P03',r.stdout)
            r=run('next','--retry','P03','--checkpoints',d);self.assertEqual(r.returncode,0);self.assertIn('PARADA: P03',r.stdout)
    def test_blocked_strong_dependency(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d);put(path,'B00');put(path,'P01');put(path,'P02');put(path,'P03');put(path,'P04','bloqueado')
            r=run('next','--checkpoints',d);self.assertEqual(r.returncode,0,r.stderr);self.assertIn('PARADA: P08',r.stdout)
            self.assertEqual(run('next','--retry','P05','--checkpoints',d).returncode,2)
    def test_review_partial_and_evolve(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d);put(path,'B00')
            for n in range(1,15):put(path,f'P{n:02}',status='bloqueado' if n==3 else 'validado')
            self.assertIn('PARADA: P15',run('next','--checkpoints',d).stdout)
            put(path,'P15','parcial');self.assertIn('PARADA: P16',run('next','--checkpoints',d).stdout)
            put(path,'P16','parcial');self.assertIn('PARADA: G01',run('next','--checkpoints',d).stdout)
            put(path,'P16','validado');self.assertEqual(run('next','--checkpoints',d).returncode,2)
    def test_unsafe_promotion_dependency(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d);put(path,'B00')
            for n in range(1,17):put(path,f'P{n:02}',status='bloqueado' if n==7 else 'parcial' if n>=15 else 'validado')
            for n in range(1,12):put(path,f'G{n:02}')
            self.assertEqual(run('next','--retry','G12','--checkpoints',d).returncode,2)
    def test_real_assisted_and_model(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d);put(path,'B00');put(path,'P01');put(path,'P02');put(path,'P03',tests=[{'id':'R05','status':'pass','evidence':'fixture','type':'fixture'}])
            self.assertEqual(run('next','--checkpoints',d).returncode,2)
            put(path,'P03',model='GPT-6.3 Astra');self.assertEqual(run('next','--checkpoints',d).returncode,2)
    def test_final_partial_and_full(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)
            for gid in G:
                put(path,gid,'bloqueado' if gid=='P03' else 'parcial' if gid in {'P15','P16','G33','G34','G35'} else 'validado')
            r=run('next','--checkpoints',d);self.assertEqual(r.returncode,2);self.assertIn('programa parcial',r.stdout)
            put(path,'G35','validado');self.assertEqual(run('next','--checkpoints',d).returncode,2)
            for gid in G:put(path,gid)
            r=run('next','--checkpoints',d);self.assertEqual(r.returncode,0,r.stderr);self.assertIn('declarados validados',r.stdout)
    def test_cost(self):
        r=run('cost','G34','--uncached','100000','--cached','500000','--output','20000')
        self.assertEqual(r.returncode,0);self.assertIn('45.000000',r.stdout)
        self.assertNotEqual(run('cost','G34','--uncached','-1','--cached','0','--output','0').returncode,0)
    def test_inventory_emits_hashed_checkpoint_and_reference_index(self):
        d=ROOT/M['policy']['checkpoint_path']
        r=run('inventory','--checkpoints',d,'--baseline','HEAD')
        self.assertIn(r.returncode,{0,1},r.stderr)
        data=json.loads(r.stdout)
        self.assertEqual(data['schema'],'orbit-checkpoint-inventory/1')
        self.assertEqual(data['head'],subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip())
        self.assertTrue(any(x['goal']=='P05' for x in data['checkpoints']))
        self.assertTrue(all('sha256' in x and 'bytes' in x for x in data['evidenceReferences']))
        self.assertNotIn('content',data)
        self.assertTrue(any(x['path'].endswith('/P05_RELATORIO.md') and x['status']=='present'
                            for x in data['evidenceReferences']))
    def test_inventory_evidence_delta_is_deterministic(self):
        previous=[{'path':'a.json','sha256':'old'},{'path':'b.json','sha256':'same'},{'path':'gone.json','sha256':'gone'}]
        current=[{'path':'a.json','sha256':'new'},{'path':'b.json','sha256':'same'},{'path':'c.json','sha256':'new'}]
        self.assertEqual(roadmap.evidence_delta(current,previous),{
            'added':['c.json'],'changed':['a.json'],'reused':['b.json'],'removed':['gone.json']})
    def test_inventory_extracts_paths_without_treating_prose_as_missing_files(self):
        text='33 testes aprovados; node --test tools/orbit/example.test.mjs; Data Doc/GOAL_003_MODULAR_V4/P15_EVIDENCE.json — resumo.'
        self.assertEqual(roadmap._path_candidates(text),[
            'Data Doc/GOAL_003_MODULAR_V4/P15_EVIDENCE.json','tools/orbit/example.test.mjs'])
    def test_inventory_rejects_invalid_baseline(self):
        r=run('inventory','--checkpoints',ROOT/M['policy']['checkpoint_path'],'--baseline','missing-ref-for-test')
        self.assertEqual(r.returncode,2)
        self.assertIn('inventory failed',r.stderr)
if __name__=='__main__':unittest.main()
