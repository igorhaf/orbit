import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HttpException } from '@nestjs/common';
import { GastroFinanceService } from './gastro-finance.plugin';
import { randomUUID } from 'node:crypto';
for (const code of ['23503', '23001', '08006']) {
  test('finance deletion preserves database error semantics for ' + code, async () => {
    const error = Object.assign(new Error('database'), { code });
    const db = {
      one: async (sql: string) => {
        if (sql.startsWith('DELETE')) throw error;
        return { id: randomUUID() };
      },
    };
    const service = new GastroFinanceService(
      db as never,
      { require: async () => undefined } as never,
      { isEnabled: () => true } as never,
    );
    for (const method of ['deleteCategory', 'deleteBankAccount'] as const) {
      await assert.rejects(service[method](randomUUID(), randomUUID(), randomUUID()), (cause) =>
        code === '08006' ? cause === error : cause instanceof HttpException && cause.getStatus() === 409,
      );
    }
  });
}
