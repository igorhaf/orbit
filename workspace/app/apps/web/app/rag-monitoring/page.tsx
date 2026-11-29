import RagMonitoringPage from '@/plugins/environment-management/RagMonitoringPage';
import type {Metadata} from 'next';

export const metadata:Metadata={title:'Monitoramento RAG | Orbita Workspace',description:'Telemetria somente leitura da arquitetura de IA por produto.'};
export default function Page(){return <RagMonitoringPage/>}
