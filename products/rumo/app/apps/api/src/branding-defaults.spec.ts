import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultRumoBranding, resolveRumoBrandingSeed } from './branding-defaults';

test('Rumo branding seed defaults match the public brand defaults', () => {
  assert.deepEqual(resolveRumoBrandingSeed({}), defaultRumoBranding);
});

test('Rumo branding seed accepts valid per-environment overrides', () => {
  assert.deepEqual(resolveRumoBrandingSeed({
    ORBIT_APP_NAME: 'Rumo de demonstração',
    ORBIT_APP_ICON_KIND: 'tree_of_life',
    ORBIT_LOGIN_TAGLINE: 'Planejamento em equipe',
    ORBIT_LOGIN_DESCRIPTION: 'Organize quadros e prazos em um só lugar.',
    ORBIT_LOGIN_BENEFITS_JSON: '["Quadros","Colaboração"]',
  }), {
    ...defaultRumoBranding,
    app_name: 'Rumo de demonstração',
    icon_kind: 'tree_of_life',
    login_tagline: 'Planejamento em equipe',
    login_description: 'Organize quadros e prazos em um só lugar.',
    login_benefits: ['Quadros', 'Colaboração'],
  });
});

test('Rumo branding seed keeps product defaults when benefits are malformed', () => {
  assert.deepEqual(resolveRumoBrandingSeed({ ORBIT_LOGIN_BENEFITS_JSON: '["", 2]' }), defaultRumoBranding);
});
