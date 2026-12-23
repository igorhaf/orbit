import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { NextFunction, Response } from 'express';
import { Db } from '../../db';
import type { PluginRegistry } from '../../execution/registries';
import type { PluginDefinition } from '../contract';

type ActorRequest = Request & { orbitActor?: string };
import { HomeEditor, MissingActor, RevisionConflict } from '../../application/adope-home';
import { MissingRecord } from '../../application/adope';
import { InvalidInput } from '../../domain/adope';
import type { HomeArea } from '../../domain/adope-home';
import { HomeStore } from '../../infrastructure/adope-home';
const areaDefinitions: Array<{
  id: string;
  name: string;
  area: HomeArea;
  route: string;
  description: string;
  readCapabilityName: string;
  writeCapabilityName: string;
}> = [
  {
    id: 'adope-homepage',
    name: 'Apresentação e identidade Adope',
    area: 'homepage',
    route: 'homepage',
    description: 'Textos institucionais, chamada principal, apresentação, percurso e rodapé da home.',
    readCapabilityName: 'Consultar apresentação e identidade da home',
    writeCapabilityName: 'Editar apresentação e identidade da home',
  },
  {
    id: 'adope-courses',
    name: 'Formação e cursos Adope',
    area: 'courses',
    route: 'courses',
    description: 'Cursos, chamadas, tópicos, status e conteúdo da seção de formação.',
    readCapabilityName: 'Consultar cursos da Adope',
    writeCapabilityName: 'Editar cursos da Adope',
  },
  {
    id: 'adope-membership',
    name: 'Associação Adope',
    area: 'membership',
    route: 'membership',
    description: 'Apresentação da associação, benefícios e chamada para participação.',
    readCapabilityName: 'Consultar conteúdo de associação da Adope',
    writeCapabilityName: 'Editar conteúdo de associação da Adope',
  },
  {
    id: 'adope-faq',
    name: 'Dúvidas e privacidade Adope',
    area: 'faq',
    route: 'faq',
    description: 'Perguntas frequentes e informações de privacidade exibidas no site.',
    readCapabilityName: 'Consultar dúvidas e privacidade da Adope',
    writeCapabilityName: 'Editar dúvidas e privacidade da Adope',
  },
  {
    id: 'adope-site-assets',
    name: 'Imagens do site Adope',
    area: 'assets',
    route: 'assets',
    description: 'Vínculos de imagens da home com a biblioteca de mídia do CMS.',
    readCapabilityName: 'Consultar imagens do site Adope',
    writeCapabilityName: 'Editar imagens do site Adope',
  },
];

const permission = (area: HomeArea, action: 'read' | 'write') => `adope.${area}.${action}`;
export const adopeHomePlugins: PluginDefinition[] = areaDefinitions.map((item) => ({
  id: item.id,
  name: item.name,
  version: '1.0.0',
  parentPlugin: 'adope-site',
  dependencies: item.area === 'assets' ? ['adope-site', 'cms-content', 'cms-media'] : ['adope-site', 'cms-content'],
  description: item.description,
  handlesRoute: (path) =>
    path === `/adope/site/${item.route}` ||
    (item.id === 'adope-site-assets' &&
      (path === '/adope/site/assets/library' || /^\/public\/adope\/media\/[0-9a-f-]{36}$/i.test(path))),
  routePermission: (path, method) =>
    path.startsWith('/public/adope/media/')
      ? null
      : permission(item.area, ['GET', 'HEAD'].includes(method) ? 'read' : 'write'),
  capabilities: [
    { id: 'content.read', name: item.readCapabilityName, permissions: [permission(item.area, 'read')] },
    { id: 'content.write', name: item.writeCapabilityName, permissions: [permission(item.area, 'write')] },
  ],
  contributions: {
    settings: [
      { id: item.id, label: item.name, href: `/site?section=${item.route}`, permission: permission(item.area, 'read') },
    ],
  },
}));

async function editorResult<T>(operation: Promise<T>) {
  try {
    return await operation;
  } catch (error) {
    if (error instanceof RevisionConflict) throw new ConflictException(error.message);
    if (error instanceof MissingActor) throw new UnauthorizedException(error.message);
    if (error instanceof MissingRecord) throw new NotFoundException(error.message);
    if (error instanceof InvalidInput) throw new BadRequestException(error.message);
    throw error;
  }
}
@Controller()
export class AdopeHomeController {
  private readonly editor: HomeEditor;
  constructor(@Inject(Db) db: Db) {
    this.editor = new HomeEditor(new HomeStore(db));
  }
  private area(value: string): HomeArea {
    const match = areaDefinitions.find((item) => item.route === value);
    if (!match) throw new NotFoundException('Área do site não encontrada.');
    return match.area;
  }
  @Get('adope/site/:section') async get(@Param('section') section: string) {
    return editorResult(this.editor.get(this.area(section)));
  }
  @Get('adope/site/assets/library') mediaLibrary() {
    return this.editor.library();
  }
  @Get('public/adope/media/:id') async publicMedia(@Param('id') id: string, @Res() response: Response) {
    const image = await this.editor.image(id);
    if (!image) return response.status(404).end();
    response.setHeader('Content-Type', image.mime);
    response.setHeader('Content-Length', String(image.data.byteLength));
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'public, max-age=3600, immutable');
    return response.send(image.data);
  }
  @Patch('adope/site/:section') async update(
    @Req() request: ActorRequest,
    @Param('section') section: string,
    @Body() body: Record<string, unknown>,
  ) {
    return editorResult(this.editor.update(this.area(section), body, request.orbitActor));
  }
}
export function adopeHomeFeatureAccess(registry: PluginRegistry) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (/^\/public\/adope\/media\/[0-9a-f-]{36}$/i.test(req.path)) {
      if (
        !registry.isEnabled('cms-toolkit') ||
        !registry.isEnabled('cms-media') ||
        !registry.isEnabled('adope-site') ||
        !registry.isEnabled('adope-site-assets')
      )
        return res.status(404).end();
      return next();
    }
    const match = req.path.match(/^\/adope\/site\/(homepage|courses|membership|faq|assets)(?:\/library)?$/);
    if (!match) return next();
    const area = areaDefinitions.find((item) => item.route === match[1]);
    if (
      !registry.isEnabled('cms-toolkit') ||
      !registry.isEnabled('cms-content') ||
      !registry.isEnabled('adope-site') ||
      !area ||
      !registry.isEnabled(area.id) ||
      (area.area === 'assets' && !registry.isEnabled('cms-media'))
    )
      return res
        .status(409)
        .json({ message: 'A composição editorial da Adope ou esta seção do CMS não está habilitada.' });
    return next();
  };
}

export function adopeHomeCmsEntryAccess(db: Db) {
  return async (req: Request & { body?: Record<string, unknown> }, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/site/entries')) return next();
    const reject = () =>
      res.status(409).json({ message: 'A página inicial é administrada pelas seções próprias do CMS da Adope.' });
    if (req.method === 'POST' && req.path === '/site/entries') {
      const slug = String(req.body?.slug || req.body?.title || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      if (slug === 'home') return reject();
      return next();
    }
    const match = req.path.match(/^\/site\/entries\/([0-9a-f-]{36})$/i);
    if (match && ['PATCH', 'DELETE'].includes(req.method)) {
      const row = await new HomeStore(db).slug(match[1]);
      if (row?.slug === 'home') return reject();
      if (req.method === 'PATCH') {
        const slug = String(req.body?.slug || req.body?.title || '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLocaleLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        if (slug === 'home') return reject();
      }
    }
    return next();
  };
}
