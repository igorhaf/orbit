// The host supplies independently signed candidates and fresh observations.
// Transport credentials grant access to the UI, never release approval.
import {createServer} from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {resolve} from 'node:path';
import {bios,promotionError,syncPage,reviewPage} from './bios.mjs';
import {repositoryMatrix} from './inventory.mjs';

const hex=/^[a-f0-9]{64}$/;
function check(ok,status){if(!ok)throw Object.assign(new Error('request-refused'),{status});}
function same(a,b){
  return typeof a==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
}
function authenticate(header,credentials){
  for(const role of ['operator','observer']){
    const secret=credentials[role];
    if(same(header,'Bearer '+secret)||same(header,'Basic '+Buffer.from(role+':'+secret).toString('base64')))return role;
  }
  return null;
}
async function readBody(req){
  let bytes=0;
  const parts=[];
  for await(const chunk of req){
    bytes+=chunk.length;
    check(bytes<=1024,413);
    parts.push(chunk);
  }
  return Buffer.concat(parts).toString('utf8');
}
export function promotionApi({root=resolve(import.meta.dirname,'..'),credentials,pending,readOnly=false,localOwner=false,checkCurrent,homRequests,stageRefresh,reviews,...dependencies}){
  check(['operator','observer'].every(role=>typeof credentials?.[role]==='string'&&hex.test(credentials[role]))&&
    credentials.operator!==credentials.observer&&typeof pending==='function',403);
  check(typeof readOnly==='boolean',403);
  // A host being verified cannot apply operations, even if its inbox changes.
  let manager,fingerprint;
  const proofs=new Map();
  async function inbox(){
    const rows=structuredClone(await pending());
    check(Array.isArray(rows)&&rows.length<=10,503);
    const requests=new Map();
    for(const row of rows){
      const key=fingerprint(row.intent);
      check(!requests.has(key),409);
      requests.set(key,row);
    }
    return requests;
  }
  async function proposals(html,feedback){
    const queue=await inbox();
    const result=[];
    for(const [token,item] of proofs)if(item.expires<=Date.now())proofs.delete(token);
    for(const request of queue.values()){
      let entry;
      try{entry=await manager.review(request);}catch(error){
        if(feedback&&request.intent?.plan?.to==='hom'){
          feedback.issue=['plan-expired','inactive-control','expired-transition-observation'].includes(error.message)
            ?'outdated':'invalid';
        }
        continue;
      }
      if(html){
        check(proofs.size<256,429);
        const token=randomBytes(32).toString('hex');
        entry.expires=Math.min(Date.now()+60000,entry.expires);
        proofs.set(token,{operation:entry.operation,expires:entry.expires});
        entry.proof=token;
      }
      result.push(entry);
    }
    return result;
  }
  let busy=false;
  const server=createServer({maxHeaderSize:8192,requestTimeout:10000,headersTimeout:5000,keepAliveTimeout:1000},async(req,res)=>{
    const reply=(status,data,html=false,download=false)=>{
      res.writeHead(status,{'Content-Type':html?'text/html; charset=utf-8':'application/json; charset=utf-8',
        'Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
        'Referrer-Policy':'same-origin','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin',
        ...(download?{'Content-Disposition':'attachment; filename="orbita-dev-hom.json"'}:{}),
        ...(status===401?{'WWW-Authenticate':'Basic realm="Orbita Control"'}:{})});
      res.end(html?data:JSON.stringify(data));
    };
    let browserForm=false;
    try{
      const endpoint='127.0.0.1:'+server.address().port;
      check(req.headers.host===endpoint&&(!req.headers.origin||req.headers.origin==='http://'+endpoint),403);
      for(const name of ['host','authorization','x-orbit-control','origin','content-type'])
        check((req.headersDistinct[name]?.length??0)<=1,400);
      const actor=authenticate(req.headers.authorization,credentials);
      check(actor,401);
      checkCurrent?.();
      const canPromote=!readOnly&&actor==='operator';
      const requests=canPromote&&localOwner&&homRequests;
      const canSync=canPromote&&localOwner&&typeof stageRefresh==='function';
      const canReview=canPromote&&localOwner&&Boolean(reviews);
      if(req.url==='/revisoes'){
        check(canReview,403);
        if(req.method==='GET'){
          try{return reply(200,reviewPage(await reviews.list()),true);}
          catch{return reply(503,reviewPage(null),true);}
        }
        check(req.method==='POST'&&req.headers.origin==='http://'+endpoint&&
          /^application\/x-www-form-urlencoded(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type']),403);
        const form=new URLSearchParams(await readBody(req));
        check([...form.keys()].join(',')==='pin,checked'&&hex.test(form.get('pin'))&&form.get('checked')==='yes',400);
        try{
          if(!await reviews.acknowledge(form.get('pin')))return reply(409,reviewPage([],true),true);
        }catch{return reply(503,reviewPage(null),true);}
        res.writeHead(303,{Location:'/revisoes','Cache-Control':'no-store'});return res.end();
      }
      if(req.method==='GET'&&req.url==='/'){
        const feedback={};
        const available=canPromote?await proposals(true,feedback):[];
        return reply(200,bios(root,available,!canPromote,localOwner,requests,feedback.issue,canSync,canReview),true);
      }
      if(req.method==='POST'&&req.url==='/stage-sync'){
        check(canSync&&req.headers.origin==='http://'+endpoint&&
          /^application\/x-www-form-urlencoded(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type']),403);
        const form=new URLSearchParams(await readBody(req));
        const slot=form.get('slot'),action=form.get('action'),pin=form.get('pin');
        check(/^(workspace|forge)-(dev|hom)$/.test(slot)&&
          ['plan','group','prepare','apply'].includes(action)&&(action!=='prepare'||slot.startsWith('workspace-'))&&
          (action==='plan'?form.size===2:form.size===3&&hex.test(pin)),400);
        check(!busy,423);
        busy=true;
        try{
          checkCurrent?.();
          const result=await stageRefresh(['--'+action,slot,...(pin?[pin]:[])]);
          return reply(200,syncPage(slot,result),true);
        }catch(error){
          const stale=error.message==='sample-plan-changed';
          return reply(stale?409:503,syncPage(slot,null,error.message),true);
        }finally{busy=false;}
      }
      const download=req.method==='GET'&&/^\/v1\/hom-requests\/([a-f0-9]{64})$/.exec(req.url);
      if(download||req.method==='POST'&&req.url==='/prepare-hom'){
        check(requests,403);
        let id=download?.[1];
        if(!download){
          check(req.headers.origin==='http://'+endpoint&&
            /^application\/x-www-form-urlencoded(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type']),403);
          browserForm=true;
          const form=new URLSearchParams(await readBody(req));
          id=form.get('id');
          check([...form.keys()].join(',')==='id'&&hex.test(id),400);
        }
        check(!busy,423);
        let record;
        try{record=requests.get(id,manager,!download);}catch{
          if(browserForm)return reply(409,promotionError('request'),true);
          check(false,409);
        }
        if(download)return reply(200,record,false,true);
        res.writeHead(303,{Location:'/#hom-request','Cache-Control':'no-store'});return res.end();
      }
      if(req.method==='GET'&&req.url==='/v1/repositories'){
        return reply(200,{matrix:repositoryMatrix(root),pending:canPromote?await proposals(false):[],
          readOnly:!canPromote,...(localOwner?{authority:'local-owner'}:{})});
      }
      check(req.method==='POST'&&['/promote','/v1/promotions'].includes(req.url),404);
      check(canPromote,403);
      let operation;
      const raw=await readBody(req);
      if(req.url==='/promote'){
        check(req.headers.origin==='http://'+endpoint&&
          /^application\/x-www-form-urlencoded(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type']),403);
        browserForm=true;
        const form=new URLSearchParams(raw);
        check([...form.keys()].sort().join(',')==='confirm,operation,proof'&&form.get('confirm')==='yes',400);
        operation=form.get('operation');
        const proof=proofs.get(form.get('proof'));
        check(proof&&proof.operation===operation&&proof.expires>Date.now(),403);
        proofs.delete(form.get('proof'));
      }else{
        check(req.headers['x-orbit-control']==='1'&&req.headers['content-type']==='application/json'&&
          !req.headers.origin&&req.headers.authorization.startsWith('Bearer '),403);
        let body;
        try{body=JSON.parse(raw);}catch{check(false,400);}
        check(body&&Object.keys(body).sort().join(',')==='confirm,operation'&&body.confirm===true,400);
        operation=body.operation;
      }
      check(typeof operation==='string'&&hex.test(operation),400);
      check(!busy,423);
      busy=true;
      try{
        const request=(await inbox()).get(operation);
        check(request,404);
        let receipt;
        try{receipt=await manager.apply(request);}catch{check(false,409);}
        if(req.url==='/promote'){res.writeHead(303,{Location:'/','Cache-Control':'no-store'});return res.end();}
        return reply(200,receipt);
      }finally{busy=false;}
    }catch(error){
      const status=[400,401,403,404,409,413,423,429].includes(error?.status)?error.status:503;
      if(browserForm)return reply(status,promotionError(status),true);
      return reply(status,{ok:false,status});
    }
  });
  server.maxConnections=16;
  return {
    async open(port=0){
      check(Number.isInteger(port)&&(port===0||port>=1024&&port<=65535),400);
      if(!readOnly&&!manager){
        const {productPromotions}=await import('./repositories.mjs');
        ({fingerprint}=await import('../tools/orbit/generation-baseline.mjs'));
        manager=productPromotions({root,...dependencies});
      }
      await new Promise((done,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',done);});
      return 'http://127.0.0.1:'+server.address().port;
    },
    async close(){
      if(server.listening)await new Promise((done,fail)=>server.close(error=>error?fail(error):done()));
      proofs.clear();
    }
  };
}
