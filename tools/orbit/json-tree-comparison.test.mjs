import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(new URL('../../workspace/app/package.json', import.meta.url));
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

function load(path, imports = {}) {
  const source = readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const sandbox = { exports: {}, require: name => imports[name] ?? require(name) };
  vm.runInNewContext(code, sandbox, { timeout: 3000 });
  return sandbox.exports;
}

test('T14 renders expandable changed ancestors and comparison controls', () => {
  const lib = load('packages/orbit-ui/src/lib/json-tree-diff.ts');
  const { JsonTreeComparison } = load('packages/orbit-ui/src/components/json-tree-comparison.tsx', { '@/lib/json-tree-diff': lib });
  const html = renderToStaticMarkup(React.createElement(JsonTreeComparison, {
    before: { outer: { old: 1, nested: { value: 'a' } } },
    after: { outer: { added: 2, nested: { value: 'b' } } },
    beforeLabel: 'r1', afterLabel: 'r2',
  }));
  assert.match(html, /Contém alterações/);
  assert.match(html, /aria-expanded="false"/);
  for (const label of ['Pesquisar', 'JSON bruto', 'Anterior', 'Próxima', 'r1', 'r2']) assert.ok(html.includes(label));
});
