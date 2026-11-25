import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateBmiPreview } from './clinical-template-preview';
import { checkRequiredPreviewFields } from './clinical-template-validation';

test('BMI template preview uses explicit kg and cm values without interpreting the result', () => {
  assert.equal(calculateBmiPreview('70', '170'), 70 / (1.7 * 1.7));
  assert.equal(calculateBmiPreview('70,5', '170,5'), 70.5 / (1.705 * 1.705));
  assert.equal(calculateBmiPreview('0', '170'), null);
  assert.equal(calculateBmiPreview('70', ''), null);
  assert.equal(calculateBmiPreview('invalid', '170'), null);
});

test('required preview checks distinguish blank, selected, false and unavailable placeholder fields', () => {
  const sections = [{ id: 'identity', title: 'Identificação', fields: [
    { id: 'name', label: 'Nome demonstrativo', type: 'text', required: true },
    { id: 'consent', label: 'Consentimento', type: 'boolean', required: true },
    { id: 'topics', label: 'Tópicos', type: 'multiple_choice', required: true },
    { id: 'budget', label: 'Orçamento', type: 'budget', required: true },
  ] }];
  const empty = checkRequiredPreviewFields(sections, {});
  assert.deepEqual(empty.missing, [
    'Identificação · Nome demonstrativo',
    'Identificação · Consentimento',
    'Identificação · Tópicos',
  ]);
  assert.deepEqual(empty.unavailable, ['Identificação · Orçamento']);

  const filled = checkRequiredPreviewFields(sections, {
    'identity:name': 'Exemplo fictício',
    'identity:consent': false,
    'identity:topics': ['Organização'],
  });
  assert.deepEqual(filled.missing, []);
  assert.deepEqual(filled.unavailable, ['Identificação · Orçamento']);
});

test('required BMI preview needs both local measurements without classification', () => {
  const sections = [{ id: 'metrics', title: 'Medidas', fields: [
    { id: 'bmi', label: 'Cálculo demonstrativo', type: 'bmi_calculation', required: true },
  ] }];
  assert.deepEqual(checkRequiredPreviewFields(sections, { 'metrics:bmi': { weightKg: '70', heightCm: '' } }).missing, ['Medidas · Cálculo demonstrativo']);
  assert.deepEqual(checkRequiredPreviewFields(sections, { 'metrics:bmi': { weightKg: '70', heightCm: '170' } }).missing, []);
});
