import { HttpException, Inject, Injectable, type OnModuleInit, type OnModuleDestroy } from '@nestjs/common';
import { Db } from '../../db';
import { isProtectedFieldEnvelope, openProtectedField, sealProtectedField } from '../../data-protector';

import { operationalRules, providerUsage } from '../../domain/operational-agents';
import { OperationalAgentUseCases } from '../../application/operational-agents';
import { PostgresAgentStore } from '../../infrastructure/operational-agents';
export type * from '../../ports/operational-agents';
export { OperationalStepError } from '../../application/operational-agents';
export { operationalBudgetPlan, finalizeOperationalBudget } from '../../domain/operational-agents';
const invalid = (message: string, status = 400): never => {
  throw new HttpException(message, status);
};
function fieldContext(namespace: string, kind: string, id: string) {
  return { pluginId: namespace, kind, recordId: id, revision: 1, path: 'value' };
}
function readProtected<T>(value: unknown, namespace: string, kind: string, id: string): T {
  if (!isProtectedFieldEnvelope(value)) return invalid('Registro de agente protegido indisponível.', 503);
  return openProtectedField<T>(value, fieldContext(namespace, kind, id));
}
export const {
  validateOperationalBudget,
  validateOperationalAgent,
  resolveOperationalChain,
  validateOperationalOutput,
  selectOperationalModel,
} = operationalRules(invalid);
export async function readOperationalProviderUsage(db: Db, userId: string, title: string, providerCalled: boolean) {
  return providerUsage(
    providerCalled,
    providerCalled ? await new PostgresAgentStore(db).providerUsage(userId, title) : null,
  );
}
@Injectable()
export class OperationalAgentService extends OperationalAgentUseCases implements OnModuleInit, OnModuleDestroy {
  private recoveryTimer: ReturnType<typeof setInterval> | undefined;

  constructor(@Inject(Db) db: Db) {
    super(new PostgresAgentStore(db), {
      invalid,
      open: readProtected,
      seal: (value, namespace, kind, id) => sealProtectedField(value, fieldContext(namespace, kind, id)),
    });
  }
  onModuleInit() {
    this.recoveryTimer = setInterval(() => void this.recoverInterrupted().catch(() => undefined), 30000);
    this.recoveryTimer.unref();
    void this.recoverInterrupted().catch(() => undefined);
  }
  onModuleDestroy() {
    if (this.recoveryTimer) clearInterval(this.recoveryTimer);
  }
}
