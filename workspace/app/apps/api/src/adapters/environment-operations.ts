import { Injectable, Inject, HttpException, OnModuleInit } from '@nestjs/common';
import { persistCompatibilityReport } from '../infrastructure/compatibility-report';
import { EnvironmentRequests } from '../application/environment-operations';
import { AccessService } from '../access/access';
import { PluginRegistry } from '../execution/registries';
import { coreVersion, inheritedCoreCompatibility } from '../plugins/core-compatibility';
import { PlatformHealthService } from '../plugins/environment-management/runtime/host-monitor';
import { ReleaseOperationsService } from '../plugins/environment-management/runtime/release-operations';
import { RagMonitoringService } from '../plugins/environment-management/runtime/rag-monitoring';
import { EnvironmentProvisioningService } from '../plugins/environment-management/runtime/provisioning';
import { SpiderOperationsService } from '../plugins/environment-management/runtime/spider-operations';

@Injectable()
export class CoreCompatibilityReport implements OnModuleInit {
  constructor(@Inject(PluginRegistry) private registry: PluginRegistry) {}
  report() {
    return {
      core: coreVersion,
      generatedAt: new Date().toISOString(),
      plugins: this.registry.list().map((p) => ({
        id: p.id,
        name: p.name,
        parentPlugin: p.parentPlugin || null,
        version: p.version,
        enabled: this.registry.isEnabled(p.id),
        dependencies: p.dependencies || [],
        coreCompatibility: p.coreCompatibility || inheritedCoreCompatibility,
      })),
    };
  }
  async onModuleInit() {
    const path = process.env.ORBIT_COMPATIBILITY_REPORT || '/data/config/runtime-compatibility.json';
    try {
      await persistCompatibilityReport(path, this.report());
    } catch (error) {
      if (process.env.ORBIT_ENV) throw error;
      console.warn('Relatório de compatibilidade não persistido neste processo local.', String(error));
    }
  }
}

@Injectable()
export class EnvironmentOperations extends EnvironmentRequests {
  constructor(
    @Inject(AccessService) access: AccessService,
    @Inject(PluginRegistry) plugins: PluginRegistry,
    @Inject(PlatformHealthService) host: PlatformHealthService,
    @Inject(RagMonitoringService) rag: RagMonitoringService,
    @Inject(ReleaseOperationsService) legacy: ReleaseOperationsService,
    @Inject(EnvironmentProvisioningService) provisioning: EnvironmentProvisioningService,
    @Inject(SpiderOperationsService) spider: SpiderOperationsService,
  ) {
    super({
      host,
      rag,
      releases: legacy,
      provisioning,
      spider,
      enabled: () => plugins.isEnabled('environment-management'),
      authorize: (user, permission) => access.require(user, permission),
      fail: (message, status) => {
        throw new HttpException(message, status);
      },
    });
  }
}
