import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {digest} from './ucs-contract.mjs';
import {workspacePolicyPanel,workspacePath} from './ocl-workspace.mjs';
import {adaptiveLaboratory} from './ocl-laboratory.mjs';

export async function workspacePreview({populate=true}={}){
  const cleanup=[];
  const host={after:fn=>cleanup.push(fn)};
  async function close(){
    for(const remove of cleanup.splice(0).reverse())await remove();
  }
  try{
    const lab=await adaptiveLaboratory(host);
    const job=lab.next();
    if(populate){
      for(let n=0;n<8;n++)await lab.trial(n<5);
      lab.approve(job);
      const last=await lab.trial(true);
      const a=last.decision.run.attempts.at(-1);
      if(a.model.connection==='other'){
        lab.registry.settle('operator','other',a.decision,{actual:{amount:.03,currency:'USD',receipt:'simulated-invoice'}});
        lab.epr.reconcile(last.job.executionId,last.decision.revision);
      }
    }
    const access=randomBytes(32).toString('hex');
    const sessions=new Map();
    const session={sessionId:digest(access),product:'workspace',canRead:true,canChange:true,job,cycle:lab.cycle};
    const server=createServer(async(req,res)=>{
      if(req.headers.host!==new URL(origin).host){res.writeHead(403);res.end();return;}
      if(req.url==='/workspace'&&req.method==='GET'){
        const authenticated=sessions.has(req.headers.cookie);
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store',
          'Content-Security-Policy':"default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"});
        res.end('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Workspace · DEV</title>'+
          '<h1>Workspace · DEV isolado</h1><p>Dados sintéticos. A sessão termina ao fechar o laboratório.</p>'+
          (authenticated?'<a href="'+workspacePath+'">IA adaptativa</a>':
          '<form method="post" action="/workspace"><label>Código temporário <input type="password" name="code" required></label><button>Entrar</button></form>')+'</html>');
        return;
      }
      if(req.url==='/workspace'&&req.method==='POST'){
        if(req.headers.origin!==origin||req.headers['content-type']!=='application/x-www-form-urlencoded'){
          res.writeHead(403);res.end();return;
        }
        let body='';
        for await(const piece of req){
          if(body.length+piece.length>256){res.writeHead(413);res.end();return;}
          body+=piece;
        }
        if(new URLSearchParams(body).get('code')!==access){res.writeHead(403);res.end();return;}
        const token='orbit_fixture='+randomBytes(24).toString('hex');
        sessions.clear();sessions.set(token,session);
        res.writeHead(303,{Location:workspacePath,'Set-Cookie':token+'; HttpOnly; SameSite=Strict; Path=/workspace'});
        res.end();
        return;
      }
      await panel(req,res);
    });
    const listen=once(server,'listening');
    server.listen(0,'127.0.0.1');
    await listen;
    cleanup.push(()=>new Promise(resolve=>server.close(resolve)));
    const origin='http://127.0.0.1:'+server.address().port;
    const panel=workspacePolicyPanel({origin,secret:randomBytes(32),authenticate:req=>sessions.get(req.headers.cookie)});
    return {origin,access,session,lab,close};
  }catch(error){await close();throw error;}
}
if(process.argv[1]===import.meta.filename){
  const lab=await workspacePreview();
  console.log('Workspace DEV · laboratório sintético · '+lab.origin+'/workspace');
  console.log('Código temporário local · '+lab.access);
  console.log('Use Ctrl+C para encerrar e descartar esta sessão.');
  process.once('SIGINT',lab.close);
  process.once('SIGTERM',lab.close);
}
