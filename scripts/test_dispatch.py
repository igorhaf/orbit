"""Testes sintéticos do despacho e integridade. Não executam o produto."""
import json,tempfile,unittest,subprocess,sys,shutil,zipfile,hashlib
from pathlib import Path
from unittest.mock import patch
from test_roadmap import put, ROOT, G
import bootstrap as B
import roadmap as R
CLI=ROOT/'scripts/dispatch.py'
def run(cmd,path,*args):return subprocess.run([sys.executable,str(CLI),cmd,'--checkpoints',str(path),*args],text=True,capture_output=True)
def pending(path):return json.loads((path/'DESPACHO_ATUAL.json').read_text())
def resume(path,**overrides):
    d=pending(path);args={'ticket':d['ticket'],'confirmation':'operador'}|overrides
    return run('resume',path,*[x for k,v in args.items() for x in ('--'+k,str(v))])
class Dispatch(unittest.TestCase):
    def test_astra_high_is_manual_and_limited_to_one_ticket(self):
        import dispatch
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder)
            original=dispatch.choose(path)
            gid=original['goal']
            for args in ({}, {'retry':gid,'escalated':True}, {'retry':'P06'}):
                with self.assertRaises(ValueError):
                    dispatch.choose(path,astra_high=True,**args)
            selected=dispatch.choose(path,retry=gid,astra_high=True)
            self.assertEqual(selected['model_id'],'gpt-6.3-astra')
            self.assertNotEqual(original['ticket'],selected['ticket'])
            for tid,source in [(original['ticket'],'operador'),(selected['ticket'],'continuo')]:
                with self.assertRaises(ValueError):
                    dispatch.resume(path,tid,source)
            dispatch.resume(path,selected['ticket'],'operador')
            put(path,gid,**dispatch.ASTRA_HIGH,escalation_approved=True,escalation_reason='fixture')
            dispatch.finish(path,gid)
            self.assertNotIn('astra_high',pending(path))
            self.assertEqual(pending(path)['model_id'],G[pending(path)['goal']]['model_id'])

    def test_sol_high_is_local_reversible_and_preserves_an_active_ticket(self):
        import dispatch
        with tempfile.TemporaryDirectory() as folder, patch.object(R,'consolidated',return_value=True):
            path=Path(folder)
            with patch.object(dispatch,'CONTINUOUS',path/'local.json'):
                original=dispatch.choose(path,retry='G03')
                with self.assertRaisesRegex(ValueError,'continuidade'):
                    dispatch.resume(path,original['ticket'],'continuo')
                dispatch.preference(path,'sol-high')
                selected=pending(path)
                self.assertEqual(selected['model_id'],'gpt-6.2-sol')
                self.assertNotEqual(original['ticket'],selected['ticket'])
                with self.assertRaisesRegex(ValueError,'ticket'):
                    dispatch.resume(path,original['ticket'],'operador')
                dispatch.preference(path,'manual')
                self.assertEqual(original['ticket'],pending(path)['ticket'])
                dispatch.preference(path,'sol-high')
                dispatch.resume(path,selected['ticket'],'continuo')
                dispatch.preference(path,'manual')
                self.assertEqual(pending(path)['status'],'em_execucao')
                self.assertFalse(dispatch.continuous(path))

    def test_consolidated_handoff_preserves_partial_review(self):
        import dispatch
        with tempfile.TemporaryDirectory() as d, patch.object(R,'consolidated',return_value=True):
            path=Path(d)
            states=dispatch.states(path)
            self.assertEqual(states['P06'],'parcial')
            self.assertEqual(sum(s in R.GOOD for s in states.values()),14)
            self.assertFalse(R.ready(R.G['G12'],states))
            first=dispatch.choose(path)
            self.assertEqual((first['goal'],first['model_id'],first['effort'],first['speed']),
                             ('P07','gpt-6.2-sol','High','Standard'))
            dispatch.resume(path,first['ticket'],'operador')
            put(path,'P07')
            dispatch.finish(path,'P07')
            self.assertIn('R11',(path/'P07_COMO_TESTAR.md').read_text())
            self.assertEqual(pending(path)['goal'],'G03')
            self.assertEqual(pending(path)['status'],'aguardando_autorizacao')
            self.assertEqual(dispatch.states(path)['P06'],'parcial')
            with self.assertRaises(ValueError):
                dispatch.choose(path,retry='B00')

    def test_archive_cannot_receive_dispatch(self):
        import dispatch
        for source,archive in R.M['archive_paths'].items():
            for path in (ROOT/source,ROOT/archive):
                with self.assertRaisesRegex(ValueError,'pasta histórica'):
                    dispatch.states(path)

    def test_reconstruction_digest_required(self):
        import dispatch
        with tempfile.TemporaryDirectory() as d, patch.object(R,'consolidated',return_value=True):
            refs=R.M['historical_review']['P07']['P06']
            with patch.dict(refs,{next(iter(refs)):'0'*64}):
                with self.assertRaisesRegex(ValueError,'revisão histórica'):
                    dispatch.choose(Path(d))

    def test_pause_and_resume(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);r=run('pause',p);self.assertEqual(r.returncode,0,r.stderr);self.assertEqual(pending(p)['goal'],'B00')
            self.assertEqual(pending(p)['status'],'aguardando_autorizacao')
            self.assertEqual(resume(p).returncode,0)
            self.assertEqual(pending(p)['status'],'em_execucao')
            self.assertEqual(run('pause',p).returncode,2)
            self.assertEqual(run('finish',p,'--goal','B00').returncode,2)
    def test_wrong_model_ticket_and_metadata(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);run('pause',p)
            self.assertEqual(resume(p,ticket='x').returncode,2)
            self.assertEqual(resume(p,confirmation='metadados').returncode,2)
            self.assertEqual(resume(p,**{'model-id':'gpt-6.2-sol'}).returncode,2)
            self.assertEqual(pending(p)['status'],'aguardando_autorizacao')
            self.assertEqual(resume(p,confirmation='metadados',**{'model-id':'gpt-6-luna','effort':'High','speed':'Standard'}).returncode,0)
    def test_direct_handoff_and_guide(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);put(p,'B00');self.assertEqual(run('pause',p,'--retry','P01').returncode,0)
            self.assertEqual(resume(p).returncode,0);put(p,'P01')
            r=run('finish',p,'--goal','P01');self.assertEqual(r.returncode,0,r.stderr);self.assertIn('Checagem principal',r.stdout)
            self.assertTrue((p/'P01_COMO_TESTAR.md').is_file())
            self.assertEqual(pending(p)['goal'],'P02');self.assertEqual(pending(p)['model_id'],'gpt-6.1-terra')
            self.assertEqual(pending(p)['status'],'aguardando_autorizacao')
    def test_b00_finish_obeys_current_package_integrity(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);run('pause',p);resume(p);put(p,'B00')
            integrity=R.validation()==0 and B.check(ROOT)==0
            r=run('finish',p,'--goal','B00')
            if integrity:
                self.assertEqual(r.returncode,0,r.stderr)
            else:
                self.assertEqual(r.returncode,2)
                self.assertIn('B00 não pode validar com pacote estruturalmente inválido',r.stderr)
    def test_stale_ticket(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);put(p,'B00');run('pause',p);put(p,'P01')
            self.assertEqual(resume(p).returncode,2)
            self.assertEqual(run('pause',p,'--refresh').returncode,0)
            self.assertEqual(pending(p)['goal'],'P02')
    def test_missing_verification(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);run('pause',p);resume(p);put(p,'B00',verification=[])
            self.assertEqual(run('finish',p,'--goal','B00').returncode,2)
    def test_blocked_independent(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)
            for i in ('B00','P01','P02'):put(p,i)
            run('pause',p);self.assertEqual(pending(p)['goal'],'P03');resume(p);put(p,'P03','bloqueado')
            self.assertEqual(run('finish',p,'--goal','P03').returncode,0);self.assertEqual(pending(p)['goal'],'P04')
    def test_b00_blocked_no_evolution(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);run('pause',p);resume(p);put(p,'B00','bloqueado')
            r=run('finish',p,'--goal','B00');self.assertEqual(r.returncode,0,r.stderr)
            self.assertEqual(pending(p)['status'],'bloqueado_sem_elegivel')
    def test_escalation_explicit(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);put(p,'B00');put(p,'P01','bloqueado')
            r=run('pause',p,'--retry','P01','--escalate');self.assertEqual(r.returncode,0,r.stderr)
            self.assertEqual(pending(p)['model_id'],'gpt-6.2-sol')
            self.assertEqual(resume(p).returncode,0)
            put(p,'P01',model='GPT-6.2 Sol',model_id='gpt-6.2-sol',effort='Medium',escalation_approved=True,escalation_reason='fixture')
            self.assertEqual(run('finish',p,'--goal','P01').returncode,0)
    def test_restore_only_missing(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);r=p/'package';r.mkdir();(r/'roadmap').mkdir()
            files={'skills/x/SKILL.md':b'canonical','skills/y/SKILL.md':b'canonical2'}
            idx={'files':{k:hashlib.sha256(v).hexdigest() for k,v in files.items()}}
            (r/B.INDEX).write_text(json.dumps(idx));(r/'skills/y').mkdir(parents=True);(r/'skills/y/SKILL.md').write_text('custom')
            z=p/'source.zip'
            with zipfile.ZipFile(z,'w') as f:
                f.write(r/B.INDEX,'ORBITA_GOAL_003_CONSOLIDADO/'+B.INDEX)
                for k,v in files.items():f.writestr('ORBITA_GOAL_003_CONSOLIDADO/'+k,v)
            self.assertEqual(B.restore(r,z),1)
            self.assertEqual((r/'skills/x/SKILL.md').read_bytes(),files['skills/x/SKILL.md'])
            self.assertEqual((r/'skills/y/SKILL.md').read_text(),'custom')
if __name__=='__main__':unittest.main()
