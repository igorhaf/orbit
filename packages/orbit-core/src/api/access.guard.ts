import {CanActivate,ExecutionContext,HttpException,Inject,Injectable} from '@nestjs/common';
import {Db} from '../db';
import {AccessService,deny,type AccessRequest} from '../adapters/access-engine';
import {AccessAdmission} from '../application/access-admission';
import {PostgresAccessResourceStore} from '../infrastructure/access-resource-store';
import {accessHostPolicy} from '../access/access-host-policy';
import {verifyInventoryRequest} from '../access/environment-inventory-auth';
import {simulatedSubjectId} from '../access/profile-simulation-context';
import {orbitContextRuntime} from '../orbit-architecture';

@Injectable()
export class AccessGuard implements CanActivate {
 private readonly admission:AccessAdmission;
 constructor(@Inject(AccessService) access:AccessService,@Inject(Db) db:Db){
  this.admission=new AccessAdmission(access,new PostgresAccessResourceStore(db),{
   ...accessHostPolicy,
   verifyInventory(request){const req=request as AccessRequest;return verifyInventoryRequest({method:req.method,path:req.originalUrl,remoteAddress:req.socket?.remoteAddress,headers:req.headers,runtime:orbitContextRuntime,secret:process.env.ORBIT_RUNTIME_INVENTORY_SECRET});},
   authorizeServiceRequest:accessHostPolicy.authorizeServiceRequest?request=>accessHostPolicy.authorizeServiceRequest!(request as AccessRequest):undefined,
   recoverMissingProfile:(path,error)=>Boolean(accessHostPolicy.recoverMissingProfileOnAuthMe&&path==='/auth/me'&&error instanceof HttpException&&error.getStatus()===accessHostPolicy.missingProfile.status),
   simulatedSubjectId,
  },deny);
 }
 canActivate(context:ExecutionContext){return this.admission.canActivate(context.switchToHttp().getRequest<AccessRequest>());}
}
