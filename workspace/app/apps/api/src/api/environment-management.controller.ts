import { isProjectInput } from '../domain/environment-operations';
import { Body, Controller, Get, HttpException, Inject, Param, Post, Put, Query, Req } from '@nestjs/common';
import { AccessService, type AccessRequest } from '../access/access';
import { EnvironmentOperations, CoreCompatibilityReport } from '../adapters/environment-operations';
import {ProductRepositorySettingsService} from '../plugins/environment-management/runtime/product-repository-settings';
@Controller('environment-management')
export class EnvironmentManagementController {
  constructor(
    @Inject(EnvironmentOperations) private operations: EnvironmentOperations,
    @Inject(CoreCompatibilityReport) private report: CoreCompatibilityReport,
    @Inject(AccessService) private access: AccessService,
    @Inject(ProductRepositorySettingsService) private repositories: ProductRepositorySettingsService,
  ) {}
  private user(req: AccessRequest) {
    if (!req.orbitActor) throw new HttpException('Autenticação necessária.', 401);
    return req.orbitActor;
  }
  private authorization(req: AccessRequest) {
    const value = req.headers?.authorization;
    return typeof value === 'string' ? value : '';
  }
  @Get() list(@Req() req: AccessRequest) {
    return this.operations.request(this.user(req), '/environments', undefined, this.authorization(req));
  }
  @Get('overview') overview(@Req() req: AccessRequest) {
    return this.operations.request(this.user(req), '/overview');
  }
  @Get('rag') rag(@Req() req: AccessRequest) {
    return this.operations.request(this.user(req), '/rag');
  }
  @Get('ai-metrics') aiMetrics(@Req() req: AccessRequest, @Query('days') days = '30') {
    if (!['7', '30', '90'].includes(days)) throw new HttpException('Período inválido; use 7, 30 ou 90 dias.', 400);
    return this.operations.request(this.user(req), `/ai-metrics?days=${days}`);
  }
  @Get('runtime') async runtime(@Req() req: AccessRequest) {
    await this.access.require(this.user(req), 'environments.read');
    return this.report.report();
  }
  @Get('repositories') async repositoriesList(@Req() req:AccessRequest){
    await this.access.require(this.user(req),'environments.read');
    return {supervisor:{repository:'orbit',branch:'main',remote:'origin'},repositories:await this.repositories.list()};
  }
  @Put('repositories/:id') async updateRepository(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:unknown){
    const actor=this.user(req);
    await this.access.require(actor,'environments.manage');
    return this.repositories.update(id,body,actor);
  }
  @Post('provision/environments') async createEnvironment(
    @Req() req: AccessRequest,
    @Body() body: Record<string, unknown>,
  ) {
    const user = this.user(req);
    await this.access.require(user, 'environments.manage');
    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body) ||
      Object.keys(body).some((key) => !['id', 'name'].includes(key)) ||
      typeof body.id !== 'string' ||
      typeof body.name !== 'string'
    )
      throw new HttpException('Solicitação inválida.', 400);
    return this.operations.request(user, '/provision/environments', body);
  }
  @Get('provision/workspaces') provisionWorkspaces(@Req() req: AccessRequest) {
    return this.operations.request(this.user(req), '/provision/workspaces', undefined, this.authorization(req));
  }
  @Get('provision/options') provisionOptions(@Req() req: AccessRequest) {
    return this.operations.request(this.user(req), '/provision/options', undefined, this.authorization(req));
  }
  @Post('provision/workspace-project') createWorkspaceProject(
    @Req() req: AccessRequest,
    @Body() body: Record<string, unknown>,
  ) {
    const user = this.user(req);
    if (!body || typeof body !== 'object' || !isProjectInput(body))
      throw new HttpException('Solicitação de projeto inválida.', 400);
    return this.operations.request(user, '/provision/workspace-project', body, this.authorization(req));
  }
  @Post('plans') plan(@Req() req: AccessRequest, @Body() body: Record<string, unknown>) {
    const user = this.user(req);
    if (!body || Object.keys(body).some((k) => k !== 'target') || typeof body.target !== 'string')
      throw new HttpException('Destino inválido.', 400);
    return this.operations.request(user, '/plans', body);
  }
  @Post('jobs') start(@Req() req: AccessRequest, @Body() body: Record<string, unknown>) {
    const user = this.user(req);
    if (
      !body ||
      Object.keys(body).some((k) => !['target', 'operation', 'planId'].includes(k)) ||
      !['check', 'update'].includes(String(body.operation)) ||
      typeof body.target !== 'string'
    )
      throw new HttpException('Operação inválida.', 400);
    return this.operations.request(user, '/jobs', body);
  }
  @Get('jobs/:id/log') log(@Req() req: AccessRequest, @Param('id') id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpException('ID inválido.', 400);
    return this.operations.request(this.user(req), '/jobs/' + id + '/log');
  }
  @Get('jobs/:id') job(@Req() req: AccessRequest, @Param('id') id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpException('ID inválido.', 400);
    return this.operations.request(this.user(req), '/jobs/' + id);
  }
  @Post('applications/:id/actions') action(
    @Req() req: AccessRequest,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    const user = this.user(req);
    if (!/^[a-z][a-z0-9-]{0,79}$/.test(id) || !body || Object.keys(body).some((k) => k !== 'action'))
      throw new HttpException('Ação inválida.', 400);
    return this.operations.action(user, id, body.action);
  }
}

@Controller('spider-operations')
export class SpiderOperationsProxyController {
  constructor(@Inject(EnvironmentOperations) private operations: EnvironmentOperations) {}
  private user(req: AccessRequest) {
    if (!req.orbitActor) throw new HttpException('Autenticação necessária.', 401);
    return req.orbitActor;
  }
  @Get() overview(@Req() req: AccessRequest) {
    return this.operations.requestSpider(this.user(req), '');
  }
  @Get('jobs/:id/logs') logs(@Req() req: AccessRequest, @Param('id') id: string, @Query('after') after?: string) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(id))
      throw new HttpException('Identificador de rastreio inválido.', 400);
    return this.operations.requestSpider(
      this.user(req),
      `/jobs/${encodeURIComponent(id)}/logs${after ? `?after=${encodeURIComponent(after)}` : ''}`,
    );
  }
  @Get('jobs/:id/demands') demands(@Req() req: AccessRequest, @Param('id') id: string) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(id))
      throw new HttpException('Identificador de rastreio inválido.', 400);
    return this.operations.requestSpider(this.user(req), `/jobs/${encodeURIComponent(id)}/demands`);
  }
  @Post('jobs/:id/demands/:demandId/approve') approve(
    @Req() req: AccessRequest,
    @Param('id') id: string,
    @Param('demandId') demandId: string,
    @Body() body: Record<string, unknown>,
  ) {
    if (
      !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(id) ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(demandId) ||
      !body ||
      Object.keys(body).some((key) => key !== 'reason') ||
      typeof body.reason !== 'string' ||
      !body.reason.trim() ||
      body.reason.length > 4000
    )
      throw new HttpException('Solicitação de aprovação inválida.', 400);
    return this.operations.requestSpider(
      this.user(req),
      `/jobs/${encodeURIComponent(id)}/demands/${encodeURIComponent(demandId)}/approve`,
      body,
    );
  }
  @Post('jobs/:id/actions') action(
    @Req() req: AccessRequest,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    if (
      !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(id) ||
      !body ||
      Object.keys(body).some((key) => !['action', 'reason'].includes(key)) ||
      !['retry', 'intervene'].includes(String(body.action)) ||
      typeof body.reason !== 'string' ||
      !body.reason.trim() ||
      body.reason.length > 4000
    )
      throw new HttpException('Solicitação de intervenção inválida.', 400);
    return this.operations.requestSpider(this.user(req), `/jobs/${encodeURIComponent(id)}/actions`, body);
  }
}
