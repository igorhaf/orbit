export type ClinicalTemplatePreviewField = {
  id: string;
  label: string;
  type: string;
  required: boolean;
};

export type ClinicalTemplatePreviewSection = {
  id: string;
  title: string;
  fields: ClinicalTemplatePreviewField[];
};

export type ClinicalPreviewStoredValue = string | string[] | boolean | { weightKg: string; heightCm: string };

const interactiveTypes = new Set([
  'text', 'long_text', 'number', 'bmi_calculation', 'boolean', 'single_choice', 'multiple_choice', 'date',
]);

export function checkRequiredPreviewFields(
  sections: ClinicalTemplatePreviewSection[],
  values: Record<string, ClinicalPreviewStoredValue>,
) {
  const missing: string[] = [];
  const unavailable: string[] = [];
  for (const section of sections) {
    for (const field of section.fields) {
      if (!field.required) continue;
      const label = `${section.title.trim() || 'Seção sem título'} · ${field.label.trim() || 'Campo sem rótulo'}`;
      if (!interactiveTypes.has(field.type)) {
        unavailable.push(label);
        continue;
      }
      const key = `${section.id}:${field.id}`;
      if (!Object.hasOwn(values, key)) {
        missing.push(label);
        continue;
      }
      const value = values[key];
      const present = field.type === 'boolean'
        ? typeof value === 'boolean'
        : field.type === 'multiple_choice'
          ? Array.isArray(value) && value.length > 0
          : field.type === 'bmi_calculation'
            ? typeof value === 'object' && !Array.isArray(value) && value.weightKg.trim() !== '' && value.heightCm.trim() !== ''
            : typeof value === 'string' && value.trim() !== '';
      if (!present) missing.push(label);
    }
  }
  return { missing, unavailable };
}
