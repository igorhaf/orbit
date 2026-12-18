import {defaultAccessHostPolicy,type AccessHostPolicy} from './access-policy';
import {authorizeSpiderOperations} from '../plugins/external-project-spider/operations-auth';
export const accessHostPolicy:AccessHostPolicy={...defaultAccessHostPolicy,authorizeServiceRequest:authorizeSpiderOperations};
