import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchesBoardSearch } from './search';

test('board search matches card titles and descriptions without accent sensitivity', () => {
  assert.equal(matchesBoardSearch('Revisar relatório', 'Integração da agenda', ['relatorio']), true);
  assert.equal(matchesBoardSearch('Planejar módulo', 'Integração da agenda clínica', ['agenda']), true);
});

test('board search requires every non-empty term but allows terms across title and description', () => {
  assert.equal(matchesBoardSearch('Revisar relatório', 'Integração da agenda', ['relatorio', 'agenda']), true);
  assert.equal(matchesBoardSearch('Revisar relatório', 'Integração da agenda', ['relatorio', 'financeiro']), false);
  assert.equal(matchesBoardSearch('Revisar relatório', 'Integração da agenda', ['  ', '']), true);
});
