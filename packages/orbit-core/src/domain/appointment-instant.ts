/** Input uses normalized date/time slots; no free-language date parsing. */
export function appointmentInstant(date:string,time:string,timeZone:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{2}:\d{2}(?::\d{2})?$/.test(time))throw new Error('Informe um dia e um horário exatos.');
 if(!timeZone)throw new Error('Configure o fuso horário dos compromissos.');
 const [year,month,day]=date.split('-').map(Number),[hour,minute,second=0]=time.split(':').map(Number);if(hour>23||minute>59||second>59||year<2000||year>2100)throw new Error('Data ou horário inválido.');
 const wall=Date.UTC(year,month-1,day,hour,minute,second),formatter=new Intl.DateTimeFormat('sv-SE',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
 const parts=(instant:number)=>Object.fromEntries(formatter.formatToParts(new Date(instant)).map(part=>[part.type,part.value]));const matches=new Set<number>();
 for(const delta of [-86400000,0,86400000]){const probe=wall+delta,p=parts(probe),offset=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second)-probe,candidate=wall-offset,c=parts(candidate);if(+c.year===year&&+c.month===month&&+c.day===day&&+c.hour===hour&&+c.minute===minute&&+c.second===second)matches.add(candidate)}
 if(matches.size!==1)throw new Error('Esse horário é inexistente ou ambíguo no fuso configurado. Escolha outro horário.');return new Date([...matches][0]).toISOString();
}

