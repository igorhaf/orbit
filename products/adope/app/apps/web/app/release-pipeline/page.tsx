import type {Metadata} from 'next';
import ProductionPipelinePage from '@/plugins/environment-management/ProductionPipelinePage';

export const metadata:Metadata={title:'Pipeline de produção | Orbita Control',description:'Pipeline de atualização de Forge para produção na Orbita Control.'};

export default function ReleasePipelineRoute(){return <ProductionPipelinePage/>}
