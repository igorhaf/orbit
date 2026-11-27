import ProvisioningPage from '@/plugins/environment-management/ProvisioningPage';
import {ControlAiStatusFooter} from '@/components/control-ai-status-footer';
import type {Metadata} from 'next';

export const metadata:Metadata={title:'Provisionamento | Orbita Control',description:'Criação controlada de ambientes e quadros de desenvolvimento.'};

export default function Page(){return <><div className="pb-16"><ProvisioningPage/></div><ControlAiStatusFooter/></>}
