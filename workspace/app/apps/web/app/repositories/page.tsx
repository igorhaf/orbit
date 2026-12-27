import RepositoriesPage from '@/plugins/environment-management/RepositoriesPage';
import type {Metadata} from 'next';

export const metadata:Metadata={title:'Repositórios | Orbita Workspace',description:'Configure os repositórios e branches dos produtos Orbita.'};
export default function RepositoriesRoute(){return <RepositoriesPage/>}
