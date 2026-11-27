import type {Metadata} from 'next';
import {ControlAiStatusFooter} from '@/components/control-ai-status-footer';
import AiEconomyPage from '@/plugins/environment-management/AiEconomyPage';

export const metadata:Metadata={title:'Economia de IA | Orbita Control',description:'Medição estimada de economia de contexto nas ações de IA dos ambientes Orbita.'};

export default function AiEconomyRoute(){return <><div className="pb-16"><AiEconomyPage/></div><ControlAiStatusFooter/></>}
