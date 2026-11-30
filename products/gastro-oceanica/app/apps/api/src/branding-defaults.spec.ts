import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultGastroBranding, resolveGastroBrandingSeed } from './branding-defaults';

test('Gastro branding seed defaults match the public brand defaults', () => {
  assert.deepEqual(resolveGastroBrandingSeed({}), defaultGastroBranding);
});

test('Gastro branding seed accepts valid per-environment overrides', () => {
  assert.deepEqual(resolveGastroBrandingSeed({
    ORBIT_APP_NAME: 'Gastro de demonstração',
    ORBIT_APP_ICON_KIND: 'tree_of_life',
    ORBIT_LOGIN_TAGLINE: 'Agenda administrativa',
    ORBIT_LOGIN_DESCRIPTION: 'Organize cadastros e horários.',
    ORBIT_LOGIN_BENEFITS_JSON: '["Agenda","Cadastros"]',
  }), {
    ...defaultGastroBranding,
    app_name: 'Gastro de demonstração',
    icon_kind: 'tree_of_life',
    login_tagline: 'Agenda administrativa',
    login_description: 'Organize cadastros e horários.',
    login_benefits: ['Agenda', 'Cadastros'],
  });
});

test('Gastro branding seed falls back when the benefit configuration is malformed', () => {
  assert.deepEqual(resolveGastroBrandingSeed({ ORBIT_LOGIN_BENEFITS_JSON: '["", 2]' }), defaultGastroBranding);
});
