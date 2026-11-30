import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OrbitLoadingState } from './orbit-loading-state';

test('renders a visible loading message and an accessible busy status', () => {
  const html = renderToStaticMarkup(React.createElement(OrbitLoadingState, { label: 'Carregando cursos…' }));

  assert.match(html, /<main[^>]*aria-busy="true"/);
  assert.match(html, /role="status"[^>]*aria-live="polite"/);
  assert.match(html, /Carregando cursos…/);
});
