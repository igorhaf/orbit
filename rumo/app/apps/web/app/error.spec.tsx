import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ErrorBoundary from './error';

test('route error boundary announces a generic failure and hides internal details', () => {
  const html = renderToStaticMarkup(React.createElement(ErrorBoundary, {
    error: Object.assign(new Error('private-diagnostic'), { digest: 'private-digest' }),
    reset: () => {},
  }));

  assert.match(html, /role="alert"/);
  assert.match(html, /Não foi possível abrir esta página/);
  assert.match(html, /Tentar novamente/);
  assert.doesNotMatch(html, /private-diagnostic|private-digest/);
});
