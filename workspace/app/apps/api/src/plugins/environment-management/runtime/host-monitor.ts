import { ConflictException, HttpException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import {controlSelected, controlStatus, controlAction, controlSummary} from './control-client';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFileSync, appendFileSync } from 'node:fs';
import { cpus, uptime } from 'node:os';
import { performance } from 'node:perf_hooks';
import { Action, numeric, parseProperties, readRegistry } from './model';

const execute = promisify(execFile);
const properties = ['Id', 'LoadState', 'ActiveState', 'SubState', 'MainPID', 'MemoryCurrent', 'CPUUsageNSec', 'ControlGroup', 'ActiveEnterTimestampMonotonic'];

@Injectable()
export class PlatformHealthService {
  private cache?: { at: number; value: unknown };
  private pending?: Promise<unknown>;
  private locks = new Set<string>();
  private cpuSamples = new Map<string, { at: number; cpu: number }>();
  private hostSample?: { total: number; idle: number };

  private async command(executable: string, args: string[], timeout = 10000) {
    if(controlSelected())throw new ServiceUnavailableException('Autoridade transferida ao CONTROL.');
    return (await execute(executable, args, { timeout, maxBuffer: 1024 * 1024, env: process.env })).stdout;
  }

  private host() {
    const memory: Record<string, number> = {};
    for (const line of readFileSync('/proc/meminfo', 'utf8').split('\n')) {
      const match = line.match(/^(\w+):\s+(\d+)\s+kB/); if (match) memory[match[1]] = Number(match[2]) * 1024;
    }
    const fields = readFileSync('/proc/stat', 'utf8').split('\n')[0].trim().split(/\s+/).slice(1).map(Number);
    const total = fields.slice(0, 8).reduce((a, b) => a + b, 0), idle = fields[3] + fields[4];
    const previous = this.hostSample; this.hostSample = { total, idle };
    const cpuPercent = previous && total > previous.total ? 100 * (1 - (idle - previous.idle) / (total - previous.total)) : 0;
    return { totalBytes: memory.MemTotal, availableBytes: memory.MemAvailable, swapUsedBytes: memory.SwapTotal - memory.SwapFree, swapTotalBytes: memory.SwapTotal, swapFreeBytes: memory.SwapFree, cpuPercent: Math.max(0, Math.min(100, cpuPercent)), cpuCount: cpus().length, uptimeSeconds: uptime() };
  }

  private async units(names: string[]) {
    const text = await this.command('systemctl', ['--user', 'show', ...names, ...properties.map(p => `--property=${p}`)]);
    return new Map(parseProperties(text).map(row => [row.Id, row]));
  }

  private async apiHealthy(url: string) {
    try { const response = await fetch(url, { signal: AbortSignal.timeout(1800) }); return response.status === 200; } catch { return false; }
  }

  async overview() {
    if(controlSelected()){
      const control=await controlStatus();
      const applications=readRegistry().applications.map(app=>{
        const host=control?.available?control.status.environments.find(item=>item.target===app.id):null;
        const components=host?.processes.map(proc=>({name:proc.unit||app.name,state:proc.state,pid:proc.pid,
          memoryBytes:proc.rss??0,cpuPercent:0}))??[];
        return {id:app.id,name:app.name,path:app.path,webUrl:app.webUrl,mode:'control',
          status:host?.healthy?'running':host?.running===false?'stopped':'unavailable',
          health:host?.healthy?'CONTROL verificou a saúde do ambiente':'Estado de serviço indisponível ou degradado no CONTROL.',
          controlsAvailable:Boolean(host?.actions.length && app.nativeReady && !app.monitoringOnly),
          memoryBytes:components.reduce((total,row)=>total+row.memoryBytes,0),cpuPercent:0,components};
      });
      return {host:this.host(),applications,phase:'control',supervisor:controlSummary(control)};
    }
    if (this.cache && Date.now() - this.cache.at < 2000) return this.cache.value;
    if (this.pending) return this.pending;
    this.pending = this.loadOverview().then(value => { this.cache = { at: Date.now(), value }; return value; }).finally(() => { this.pending = undefined; });
    return this.pending;
  }

  private async loadOverview() {
    const registry = readRegistry();
    const states = await this.units(registry.applications.filter(a => !a.monitoringOnly).flatMap(a => a.components.map(c => c.unit)));
    const now = performance.now();
    const applications = await Promise.all(registry.applications.map(async app => {
      if (app.monitoringOnly) {
        const [apiHealthy, webHealthy] = await Promise.all([this.apiHealthy(app.apiUrl), this.apiHealthy(app.webUrl)]);
        const healthyCount = Number(apiHealthy) + Number(webHealthy);
        return {
          id: app.id, name: app.name, path: app.path, webUrl: app.webUrl, mode: 'monitoring-only',
          status: healthyCount === 2 ? 'running' : healthyCount === 1 ? 'partial' : 'unavailable',
          health: `Observação HTTP: frontend ${webHealthy ? 'saudável' : 'indisponível'}; API ${apiHealthy ? 'saudável' : 'indisponível'}. Ações de processo não configuradas.`,
          controlsAvailable: false, memoryBytes: 0, cpuPercent: 0,
          components: app.components.map(component => ({ kind: component.kind, unit: component.unit, status: component.kind === 'api' ? apiHealthy ? 'healthy' : 'unhealthy' : webHealthy ? 'healthy' : 'unhealthy', pid: null, memoryBytes: 0, cpuPercent: 0 })),
        };
      }
      const components = app.components.map(component => {
        const state = states.get(component.unit) || {};
        const cpu = numeric(state.CPUUsageNSec); const previous = this.cpuSamples.get(component.unit);
        this.cpuSamples.set(component.unit, { at: now, cpu });
        const cpuPercent = previous && now > previous.at ? Math.max(0, cpu - previous.cpu) / ((now - previous.at) * 1e6) * 100 : 0;
        return { kind: component.kind, unit: component.unit, unitStatus: state.LoadState === 'not-found' ? 'not-found' : state.ActiveState || 'inactive', status: 'unknown', pid: numeric(state.MainPID), memoryBytes: numeric(state.MemoryCurrent), cpuPercent };
      });
      const [apiHealthy, webHealthy] = await Promise.all([this.apiHealthy(app.apiUrl), this.apiHealthy(app.webUrl)]);
      for (const component of components) component.status = component.kind === 'api' ? apiHealthy ? 'healthy' : 'unhealthy' : webHealthy ? 'healthy' : 'unhealthy';
      const healthyCount = Number(apiHealthy) + Number(webHealthy);
      const active = components.filter(c => c.unitStatus === 'active').length;
      const healthy = healthyCount === 2;
      const status = !app.nativeReady ? 'migration' : healthy ? 'running' : healthyCount === 1 ? 'partial' : components.some(c => c.unitStatus === 'failed') ? 'failed' : active ? 'starting' : 'inactive';
      const controlsAvailable = app.nativeReady && (active === components.length || healthyCount === 0);
      const health = !app.nativeReady ? 'Aguardando configuração'
        : healthy ? controlsAvailable ? 'Frontend e API saudáveis' : 'Frontend e API saudáveis; processo externo ao supervisor do Workspace'
          : healthyCount === 1 ? 'Frontend ou API parcialmente disponível' : active ? 'Serviços locais sem resposta HTTP' : 'Serviços parados';
      return { id: app.id, name: app.name, path: app.path, webUrl: app.webUrl, mode: 'development', status, health, controlsAvailable, memoryBytes: components.reduce((n, c) => n + c.memoryBytes, 0), cpuPercent: components.reduce((n, c) => n + c.cpuPercent, 0), components };
    }));
    return { host: this.host(), applications, phase: registry.phase };
  }

  private log(entry: Record<string, unknown>) {
    if (process.env.ORBIT_ENVIRONMENT_AUDIT) appendFileSync(process.env.ORBIT_ENVIRONMENT_AUDIT, JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n', { mode: 0o600 });
  }


  async authorizedAction(actor:string,id:string,action:Action){
    return this.action(id,action,actor);
  }

  async action(id: string, action: Action, actor?:string) {
    const app = readRegistry().applications.find(a => a.id === id); if (!app) throw new NotFoundException('Aplicação não encontrada');
    if (app.monitoringOnly) throw new ConflictException('Este ambiente está listado para monitoramento; as ações de processo não estão configuradas.');
    if (!app.nativeReady) throw new ConflictException('Migração em andamento: aplicação ainda não liberada.');
    if(controlSelected()){
      if(!actor)throw new ConflictException('É necessário identificar o operador do Workspace.');
      this.cache=undefined;
      return controlAction(actor,id,action);
    }
    if (this.locks.has(id)) throw new ConflictException('Outra operação está em andamento nesta aplicação.');
    this.locks.add(id); this.cache = undefined;
    try {
      const [apiHealthy, webHealthy] = await Promise.all([this.apiHealthy(app.apiUrl), this.apiHealthy(app.webUrl)]);
      if (action === 'start' && apiHealthy && webHealthy) return { ok: true, message: `${app.name}: frontend e API já estão saudáveis.` };
      if (action !== 'start' && apiHealthy && webHealthy) {
        const states = await this.units(app.components.map(component => component.unit));
        if (!app.components.every(component => states.get(component.unit)?.ActiveState === 'active')) {
          throw new ConflictException('O ambiente responde por um supervisor externo ao Workspace; parar ou reiniciar não foi aplicado.');
        }
      }
      const ordered = [...app.components].sort((a, b) => (a.kind === 'web' ? -1 : 1) - (b.kind === 'web' ? -1 : 1));
      if (action !== 'start') await this.command('systemctl', ['--user', 'stop', ...ordered.map(c => c.unit)], 30000);
      if (action !== 'stop') await this.command('systemctl', ['--user', 'start', ...[...ordered].reverse().map(c => c.unit)], 30000);
      this.log({ application: id, action, ok: true });
      return { ok: true, message: action === 'stop' ? `${app.name}: serviços parados.` : `${app.name}: inicialização solicitada. O estado será atualizado automaticamente.` };
    } catch (error) {
      this.log({ application: id, action, ok: false });
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException('O serviço não concluiu a operação. Consulte o journal do serviço correspondente.');
    } finally { this.locks.delete(id); this.cache = undefined; }
  }

}
