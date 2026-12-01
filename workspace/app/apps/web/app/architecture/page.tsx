import ArchitectureMapPage from '@/plugins/environment-management/ArchitectureMapPage';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Arquitetura em tempo real | Orbita Workspace',
  description: 'Diagrama operacional atualizado do Workspace, Forge e ambientes Orbita.',
};

export default function ArchitectureRoute() {
  return <ArchitectureMapPage />;
}
