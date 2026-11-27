import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasEffectivePermission } from './permissions';

test('ROOT wildcard grants UI access while simulated roles keep only their effective permissions', () => {
  assert.equal(hasEffectivePermission({ is_root: true, permissions: ['*'] }, 'plugin.gastro-reports.read'), true);
  assert.equal(hasEffectivePermission({ is_root: false, permissions: ['plugin.gastro-clinic.read'] }, 'plugin.gastro-clinic.read'), true);
  assert.equal(hasEffectivePermission({ is_root: false, permissions: ['plugin.gastro-clinic.read'] }, 'plugin.gastro-reports.read'), false);
  assert.equal(hasEffectivePermission({ is_root: false, permissions: [] }, 'plugin.gastro-clinic.read'), false);
});
