import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasEffectivePermission } from './permissions';

test('ROOT wildcard grants UI access while simulated roles keep only their effective permissions', () => {
  assert.equal(hasEffectivePermission({ is_root: true, permissions: ['*'] }, 'plugin.exampleB-reports.read'), true);
  assert.equal(hasEffectivePermission({ is_root: false, permissions: ['plugin.exampleB-clinic.read'] }, 'plugin.exampleB-clinic.read'), true);
  assert.equal(hasEffectivePermission({ is_root: false, permissions: ['plugin.exampleB-clinic.read'] }, 'plugin.exampleB-reports.read'), false);
  assert.equal(hasEffectivePermission({ is_root: false, permissions: [] }, 'plugin.exampleB-clinic.read'), false);
});
