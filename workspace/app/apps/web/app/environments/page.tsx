import EnvironmentsPageContent from '@/plugins/environment-management/EnvironmentsPage';
import type {Metadata} from 'next';

export const metadata:Metadata={title:'Ambientes | Orbita Workspace',description:'Monitoramento, compatibilidade e operações dos ambientes Orbita.'};

export default function EnvironmentsPage(){return <EnvironmentsPageContent/>}
