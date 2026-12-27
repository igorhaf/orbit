// Test the server we just bound on an ephemeral loopback port. Never send a
// credential to an operator-supplied address or follow a redirect.
import {request} from 'node:http';
import {isDeepStrictEqual} from 'node:util';

const check=ok=>{if(!ok)throw Error('control-bios-check-failed');};
export async function checkBiosAccess(server,credentials,matrix){
  const url=await server.open(0);
  try{
    check(/^http:\/\/127\.0\.0\.1:[0-9]+$/.test(url));
    function visit(path,authorization,expected,method='GET'){
      return new Promise((resolve,reject)=>{
        const headers=authorization?{authorization}:{};
        const req=request(url+path,{method,agent:false,headers,signal:AbortSignal.timeout(8000)},async res=>{
          try{
            check(res.statusCode===expected&&res.headers['cache-control']==='no-store');
            const chunks=[];
            let size=0;
            for await(const chunk of res){
              size+=chunk.length;
              check(size<131072);
              chunks.push(chunk);
            }
            const body=Buffer.concat(chunks).toString('utf8');
            check(res.complete&&!Object.values(credentials).some(secret=>body.includes(secret)));
            resolve(body);
          }catch(error){res.destroy();reject(error);}
        });
        req.once('error',reject);
        req.end();
      });
    }
    await visit('/',null,401);
    const basic='Basic '+Buffer.from('observer:'+credentials.observer).toString('base64');
    const operator='Bearer '+credentials.operator;
    const html=await visit('/',basic,200);
    check(html.includes('Somente leitura')&&!html.includes('<form')&&matrix.every(row=>html.includes(row.commit)));
    const data=JSON.parse(await visit('/v1/repositories',operator,200));
    check(data.readOnly===true&&isDeepStrictEqual(data.matrix,matrix)&&isDeepStrictEqual(data.pending,[]));
    await visit('/v1/promotions',operator,403,'POST');
    await visit('/promote',operator,403,'POST');
    return {readOnly:true,authenticatedRoles:2,branches:matrix.length,writeRoutesDenied:2};
  }finally{await server.close();}
}
