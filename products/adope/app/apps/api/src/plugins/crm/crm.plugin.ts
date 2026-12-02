import { Body, Controller, Get, Inject, Injectable, Param, Patch, Post, Req, HttpException } from '@nestjs/common';
import type { Request } from 'express';
import { Db } from '../../db';
import type { PluginDefinition } from '../contract';

type ActorRequest = Request & { orbitActor?: string };
const fail = (message: string, status = 400): never => { throw new HttpException({ message }, status); };
const clean = (value: unknown, label: string, max: number, required = false) => {
  if (typeof value !== 'string') return required ? fail(`${label} inválido.`) : '';
  const result = value.trim();
  if ((required && !result) || result.length > max) fail(`${label} inválido.`);
  return result;
};
const validId = (value: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(value)) fail('ID inválido.');
  return value;
};

export const crmToolkitPlugin: PluginDefinition = {
  id: 'crm-toolkit', name: 'Toolkit de CRM', version: '1.0.0',
  description: 'Base agnóstica para composição de CRM. Sem subplugins não registra rotas nem recursos de produto.',
};

export const crmLeadsPlugin: PluginDefinition = {
  id: 'crm-leads', name: 'Contatos e oportunidades', version: '1.0.0', parentPlugin: 'crm-toolkit',
  dependencies: ['crm-toolkit'],
  description: 'Recebe contatos consentidos e oferece uma caixa de entrada protegida para acompanhamento.',
  handlesRoute: path => path.startsWith('/crm/leads') || path === '/public/adope/inquiries',
  routePermission: (path, method) => path === '/public/adope/inquiries' ? null : `crm.leads.${['GET', 'HEAD'].includes(method) ? 'read' : 'write'}`,
  capabilities: [{ id: 'leads.read', name: 'Ler contatos', permissions: ['crm.leads.read'] }, { id: 'leads.write', name: 'Acompanhar contatos', permissions: ['crm.leads.write'] }],
  contributions: { navigation: [{ id: 'crm-leads', label: 'Contatos', href: '/crm/leads', permission: 'crm.leads.read', order: 13 }] },
};

@Injectable()
export class CrmService {
  constructor(@Inject(Db) private db: Db) {}

  async submit(body: Record<string, unknown>) {
    const name = clean(body.name, 'Nome', 120, true);
    const email = clean(body.email, 'E-mail', 254, true).toLowerCase();
    const city = clean(body.city, 'Cidade', 100, true);
    const subject = clean(body.subject, 'Assunto', 40, true);
    const message = clean(body.message, 'Mensagem', 2000, true);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('E-mail inválido.');
    if (!['encontrar-doula', 'associacao', 'formacao', 'contato'].includes(subject)) fail('Assunto inválido.');
    if (body.consent !== true) fail('É necessário consentir com o registro do contato.');
    return this.db.one('INSERT INTO crm_leads(name,email,city,subject,message,consent,source) VALUES($1,$2,$3,$4,$5,true,$6) RETURNING id,created_at', [name, email, city, subject, message, 'adope-site']);
  }

  list() {
    return this.db.query('SELECT id,name,email,city,subject,message,status,created_at,reviewed_at FROM crm_leads WHERE source=$1 ORDER BY created_at DESC LIMIT 250', ['adope-site']);
  }

  async markReviewed(actor: string, leadId: string) {
    const result = await this.db.query('UPDATE crm_leads SET status=\'reviewed\',reviewed_at=now(),reviewed_by=$2 WHERE id=$1 AND source=$3 RETURNING id', [validId(leadId), actor, 'adope-site']);
    if (!result.length) return fail('Contato não encontrado.', 404);
    return { ok: true };
  }
}

@Controller()
export class CrmController {
  constructor(@Inject(CrmService) private crm: CrmService) {}
  private actor(req: ActorRequest) { if (!req.orbitActor) return fail('Autenticação necessária.', 401); return req.orbitActor; }
  @Get('crm/leads') leads() { return this.crm.list(); }
  @Patch('crm/leads/:id/review') review(@Req() req: ActorRequest, @Param('id') leadId: string) { return this.crm.markReviewed(this.actor(req), leadId); }
  @Post('public/adope/inquiries') submit(@Body() body: Record<string, unknown>) { return this.crm.submit(body); }
}
