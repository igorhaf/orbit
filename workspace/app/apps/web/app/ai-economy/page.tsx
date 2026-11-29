import type {Metadata} from 'next';
import AiEconomyPage from '@/plugins/environment-management/AiEconomyPage';

export const metadata:Metadata={title:'Economia de IA | Orbita Workspace',description:'Medição estimada de economia de contexto nas ações de IA dos ambientes Orbita.'};

export default function AiEconomyRoute(){return <AiEconomyPage/>}
