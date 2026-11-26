import {ControlAiStatusFooter} from '@/components/control-ai-status-footer';
import EnvironmentsPageContent from '@/plugins/environment-management/EnvironmentsPage';
import type {Metadata} from 'next';

export const metadata:Metadata={title:'Ambientes | Orbita Control',description:'Monitoramento, compatibilidade e operações dos ambientes Orbita.'};

export default function EnvironmentsPage(){return <><div className="pb-16"><EnvironmentsPageContent/></div><ControlAiStatusFooter/></>}
