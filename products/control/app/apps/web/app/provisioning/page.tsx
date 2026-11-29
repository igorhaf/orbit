import ProvisioningPage from '@/plugins/environment-management/ProvisioningPage';
import type {Metadata} from 'next';

export const metadata:Metadata={title:'Provisionamento | Orbita Control',description:'Criação controlada de ambientes e quadros de desenvolvimento.'};

export default function Page(){return <ProvisioningPage/>}
