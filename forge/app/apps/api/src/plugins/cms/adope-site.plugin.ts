import type { PluginDefinition } from '../contract';
import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import { Db } from '../../db';

import { PublishedSite } from '../../application/adope';
import { SiteStore } from '../../infrastructure/adope';
import { publicResult, siteList } from '../../adapters/adope';
/** Adope's product-owned defaults for the reusable Orbit CMS toolkit. */
export const adopeSitePlugin: PluginDefinition = {
  id: 'adope-site',
  name: 'Site Adope',
  version: '1.1.0',
  parentPlugin: 'cms-toolkit',
  dependencies: [
    'cms-toolkit',
    'cms-content',
    'cms-media',
    'cms-taxonomy',
    'cms-navigation',
    'cms-templates',
    'crm-toolkit',
    'crm-leads',
  ],
  description: 'Composição e identidade editorial do site Adope sobre os plugins CMS base.',
  configuration: [
    { key: 'ADOPE_SITE_TITLE', label: 'Título do site', secret: false },
    { key: 'ADOPE_SITE_DESCRIPTION', label: 'Descrição do site', secret: false },
    { key: 'ADOPE_SITE_LOGO_URL', label: 'Logo do site', secret: false },
  ],
  handlesRoute: (path) =>
    path === '/public/adope/home' ||
    path === '/public/adope/entries' ||
    path.startsWith('/public/adope/entries/') ||
    path.startsWith('/public/adope/navigation/') ||
    path === '/public/adope/inquiries',
  routePermission: () => null,
  contributions: {
    navigation: [{ id: 'adope-site', label: 'Site', href: '/site', permission: 'cms.content.read', order: 12 }],
  },
};

@Controller()
export class AdopeSiteController {
  private readonly site: PublishedSite;
  constructor(@Inject(Db) db: Db) {
    this.site = new PublishedSite(new SiteStore(db));
  }
  @Get('public/adope/home') home() {
    return publicResult(() => this.site.home());
  }
  @Get('public/adope/entries') entries(@Query('kind') kind?: string) {
    return siteList(() => this.site.entries(kind));
  }
  @Get('public/adope/entries/:slug') entry(@Param('slug') slug: string) {
    return publicResult(() => this.site.entry(slug));
  }
  @Get('public/adope/navigation/:location') navigation(@Param('location') location: string) {
    return this.site.navigation(location);
  }
}
