import type {Metadata} from 'next';
import ProductionPipelinePage from '@/plugins/environment-management/ProductionPipelinePage';

export const metadata:Metadata={title:'Pipeline de produção | Orbita Workspace',description:'Pipeline de atualização de Forge para produção pela interface Workspace.'};

export default function ReleasePipelineRoute(){return <ProductionPipelinePage/>}
