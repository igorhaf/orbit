export function validateProjectChecks(value:unknown):string[][] {
  if(value===undefined)return [];
  if(!Array.isArray(value)||value.length>10||value.some(command=>!Array.isArray(command)||!command.length||command.length>30||command.some(argument=>typeof argument!=='string'||argument.length>2000||argument.includes('\0')||argument.includes('\n'))||!/^[a-zA-Z0-9_.-]+$/.test(command[0])))throw new Error('Verificações do projeto inválidas: use listas de executável e argumentos.');
  return value.map(command=>[...command]);
}

export class ProjectCheckFailure extends Error {
  constructor(readonly index:number,message:string){super(message);this.name='ProjectCheckFailure';}
}
