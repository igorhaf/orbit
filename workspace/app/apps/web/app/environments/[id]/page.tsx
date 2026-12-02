import EnvironmentDetailPage from '@/plugins/environment-management/EnvironmentDetailPage';
import type {Metadata} from 'next';

export const metadata:Metadata={title:'Ambiente | Orbita Workspace',description:'Detalhes operacionais, compatibilidade e plugins instalados no ambiente.'};

export default function EnvironmentRoute(){return <EnvironmentDetailPage/>}
