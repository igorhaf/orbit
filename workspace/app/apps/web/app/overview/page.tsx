import OrbitaOverviewPage from '@/plugins/environment-management/OrbitaOverviewPage';
import type {Metadata} from 'next';

export const metadata:Metadata={title:'Visão da plataforma | Orbita Workspace',description:'Saúde dos serviços e recursos operacionais da Orbita.'};
export default function Page(){return <OrbitaOverviewPage/>}
