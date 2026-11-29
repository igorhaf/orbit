import SpiderOperationsPage from '@/plugins/spider-operations/SpiderOperationsPage';
import type {Metadata} from 'next';

export const metadata:Metadata={title:'Rastreios externos | Orbita Workspace',description:'Acompanhamento operacional de rastreios executados pelo Forge.'};
export default function Page(){return <SpiderOperationsPage/>}
