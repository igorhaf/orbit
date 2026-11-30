import type {Metadata} from 'next';
import ArchitectureMapPage from '@/plugins/environment-management/ArchitectureMapPage';

export const metadata:Metadata={title:'Arquitetura em tempo real | Orbita Control',description:'Fluxo operacional atualizado do Workspace ao Forge e à validação Core.'};

export default function ArchitectureRoute() {
  return <ArchitectureMapPage />;
}
