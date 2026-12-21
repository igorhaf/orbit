import {HttpException} from '@nestjs/common';
import {createHash,randomBytes} from 'node:crypto';
import type {IntegrationReject,OAuthStateCodec} from '../ports/external-integration';

export const rejectIntegration:IntegrationReject=(message,status)=>{throw new HttpException(message,status);};
export const integrationOAuthState:OAuthStateCodec={
  generate:()=>randomBytes(32).toString('base64url'),
  digest:state=>createHash('sha256').update(state).digest('hex'),
};
