import { Body, Controller, Get, Inject, Injectable, Param, Patch, Post, Req, HttpException } from '@nestjs/common';
import type { Request } from 'express';
import { Db } from '../../db';
import type { PluginDefinition } from '../contract';

type ActorRequest = Request & { orbitActor?: string };
const fail = (message: string, status = 400): never => {
  throw new HttpException({ message }, status);
};
import { Contacts } from '../../application/adope';
import { LeadStore } from '../../infrastructure/adope';
import { apiResult } from '../../adapters/adope';
export const crmToolkitPlugin: PluginDefinition = {
  id: 'crm-toolkit',
  name: 'Toolkit de CRM',
  version: '1.0.0',
  description: 'Base agnóstica para composição de CRM. Sem subplugins não registra rotas nem recursos de produto.',
};

export const crmLeadsPlugin: PluginDefinition = {
  id: 'crm-leads',
  name: 'Contatos e oportunidades',
  version: '1.0.0',
  parentPlugin: 'crm-toolkit',
  dependencies: ['crm-toolkit'],
  description: 'Recebe contatos consentidos e oferece uma caixa de entrada protegida para acompanhamento.',
  handlesRoute: (path) => path.startsWith('/crm/leads') || path === '/public/adope/inquiries',
  routePermission: (path, method) =>
    path === '/public/adope/inquiries' ? null : `crm.leads.${['GET', 'HEAD'].includes(method) ? 'read' : 'write'}`,
  capabilities: [
    { id: 'leads.read', name: 'Ler contatos', permissions: ['crm.leads.read'] },
    { id: 'leads.write', name: 'Acompanhar contatos', permissions: ['crm.leads.write'] },
  ],
  contributions: {
    navigation: [{ id: 'crm-leads', label: 'Contatos', href: '/crm/leads', permission: 'crm.leads.read', order: 13 }],
  },
};

@Injectable()
export class CrmService {
  private readonly contacts: Contacts;
  constructor(@Inject(Db) db: Db) {
    this.contacts = new Contacts(new LeadStore(db));
  }
  submit(body: Record<string, unknown>) {
    return apiResult(() => this.contacts.submit(body));
  }
  list() {
    return this.contacts.list();
  }
  markReviewed(actor: string, id: string) {
    return apiResult(() => this.contacts.review(actor, id));
  }
}
@Controller()
export class CrmController {
  constructor(@Inject(CrmService) private crm: CrmService) {}
  private actor(req: ActorRequest) {
    if (!req.orbitActor) return fail('Autenticação necessária.', 401);
    return req.orbitActor;
  }
  @Get('crm/leads') leads() {
    return this.crm.list();
  }
  @Patch('crm/leads/:id/review') review(@Req() req: ActorRequest, @Param('id') leadId: string) {
    return this.crm.markReviewed(this.actor(req), leadId);
  }
  @Post('public/adope/inquiries') submit(@Body() body: Record<string, unknown>) {
    return this.crm.submit(body);
  }
}
