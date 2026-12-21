type Reject=(message:string,status:number)=>never;
export type AccessException={permission_id:string;effect:string};
export function validatedPrivileges(values:unknown,catalog:()=>string[],reject:Reject):string[]{
  if(!Array.isArray(values)||values.some(value=>typeof value!=='string'||!catalog().includes(value)))return reject('Privilégios inválidos.',400);
  return [...new Set(values)];
}
export function accessExceptions(account:{is_root:boolean},values:unknown,catalog:()=>string[],reject:Reject):AccessException[]{
  if(account.is_root)return reject('ROOT possui acesso total e não recebe restrições.',403);
  if(!Array.isArray(values))return reject('Exceções inválidas.',400);
  return values.map(row=>{
    if(!row||typeof row.permission_id!=='string'||!['allow','deny'].includes(row.effect))return reject('Exceção inválida.',400);
    validatedPrivileges([row.permission_id],catalog,reject);
    return {permission_id:row.permission_id,effect:row.effect};
  });
}
