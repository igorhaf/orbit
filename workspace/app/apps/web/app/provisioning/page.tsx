import ProvisioningPage from '@/plugins/environment-management/ProvisioningPage';
import type {Metadata} from 'next';

export const metadata:Metadata={title:'Provisionamento | Orbita Workspace',description:'Criação controlada de ambientes e projetos de desenvolvimento.'};
export default function Page(){return <ProvisioningPage/>}
