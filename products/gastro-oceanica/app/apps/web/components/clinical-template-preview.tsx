'use client';

type TemplateField = {
  id: string;
  label: string;
  type: 'text' | 'long_text' | 'number' | 'bmi_calculation' | 'boolean' | 'single_choice' | 'multiple_choice' | 'date' | 'table_lookup' | 'budget' | 'dpp_ig' | 'growth_curve' | 'optical_prescription' | 'odontogram';
  required: boolean;
  unit?: string;
  decimal_places?: number;
  options?: string[];
};

type BmiPreviewValue = { weightKg: string; heightCm: string };
export type ClinicalPreviewValue = string | string[] | boolean | BmiPreviewValue;

export function calculateBmiPreview(weightKg: string, heightCm: string): number | null {
  const weight = Number(weightKg.trim().replace(',', '.'));
  const height = Number(heightCm.trim().replace(',', '.')) / 100;
  if (!Number.isFinite(weight) || !Number.isFinite(height) || weight <= 0 || height <= 0) return null;
  return weight / (height * height);
}

const fieldTypeLabels: Record<TemplateField['type'], string> = {
  text: 'Texto curto', long_text: 'Texto longo', number: 'Numérico', bmi_calculation: 'Cálculo IMC', boolean: 'Verdadeiro ou falso',
  single_choice: 'Escolher de uma lista', multiple_choice: 'Múltipla escolha', date: 'Data', table_lookup: 'Buscar em tabelas',
  budget: 'Orçamento', dpp_ig: 'Cálculo DPP e IG', growth_curve: 'Curva de crescimento', optical_prescription: 'Prescrição de óculos', odontogram: 'Odontograma',
};

export function ClinicalTemplatePreviewField({
  field,
  value,
  onChange,
  inputClassName,
}: {
  field: TemplateField;
  value: ClinicalPreviewValue | undefined;
  onChange: (value: ClinicalPreviewValue) => void;
  inputClassName: string;
}) {
  let control: React.ReactNode;
  if (field.type === 'bmi_calculation') {
    const measurements = value && typeof value === 'object' && !Array.isArray(value)
      ? value as BmiPreviewValue
      : { weightKg: '', heightCm: '' };
    const result = calculateBmiPreview(measurements.weightKg, measurements.heightCm);
    control = <div className="space-y-2">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-medium">Peso (kg)
          <input
            aria-label="Peso em quilogramas para prévia do IMC"
            inputMode="decimal"
            type="text"
            className={inputClassName}
            value={measurements.weightKg}
            onChange={event => onChange({ ...measurements, weightKg: event.currentTarget.value })}
          />
        </label>
        <label className="text-xs font-medium">Altura (cm)
          <input
            aria-label="Altura em centímetros para prévia do IMC"
            inputMode="decimal"
            type="text"
            className={inputClassName}
            value={measurements.heightCm}
            onChange={event => onChange({ ...measurements, heightCm: event.currentTarget.value })}
          />
        </label>
      </div>
      <output aria-live="polite" className="block rounded border border-dashed p-3 text-xs text-[#626f86]">
        {result === null ? 'Informe peso e altura válidos para a prévia.' : `IMC demonstrativo: ${result.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`}
        {' '}· cálculo local, sem classificação clínica ou salvamento
      </output>
    </div>;
  } else if (field.type === 'single_choice' || field.type === 'multiple_choice') {
    const options = (field.options || []).filter(option => option.trim());
    control = <select
      aria-label={field.label || fieldTypeLabels[field.type]}
      className={inputClassName}
      multiple={field.type === 'multiple_choice'}
      value={field.type === 'multiple_choice' ? (Array.isArray(value) ? value : []) : (typeof value === 'string' ? value : '')}
      onChange={event => onChange(field.type === 'multiple_choice'
        ? Array.from(event.currentTarget.selectedOptions, option => option.value)
        : event.currentTarget.value)}
    >
      {field.type === 'single_choice' && <option value="">Selecione</option>}
      {options.map(option => <option key={option} value={option}>{option}</option>)}
    </select>;
  } else if (field.type === 'boolean') {
    control = <input
      aria-label={field.label || fieldTypeLabels.boolean}
      type="checkbox"
      checked={value === true}
      onChange={event => onChange(event.currentTarget.checked)}
      className="h-5 w-5 accent-[#0c66e4]"
    />;
  } else if (field.type === 'text' || field.type === 'number' || field.type === 'date') {
    control = <div className="flex items-center gap-2">
      <input
        aria-label={field.label || fieldTypeLabels[field.type]}
        type={field.type}
        step={field.type === 'number' && field.decimal_places !== undefined ? 10 ** -field.decimal_places : undefined}
        className={inputClassName}
        value={typeof value === 'string' ? value : ''}
        onChange={event => onChange(event.currentTarget.value)}
      />
      {field.type === 'number' && field.unit && <span className="shrink-0 text-sm text-[#626f86]">{field.unit}</span>}
    </div>;
  } else if (field.type === 'long_text') {
    control = <textarea
      aria-label={field.label || fieldTypeLabels.long_text}
      className={inputClassName}
      rows={3}
      value={typeof value === 'string' ? value : ''}
      onChange={event => onChange(event.currentTarget.value)}
    />;
  } else {
    control = <span className="mt-1 block rounded border border-dashed p-3 text-xs text-[#626f86]">
      {fieldTypeLabels[field.type]} · prévia sem cálculo, consulta ou gravação clínica
    </span>;
  }

  return <label className="block text-sm">
    <span className="mb-1 block">{field.label || 'Campo sem rótulo'}{field.required && <span aria-hidden="true"> *</span>}</span>
    {control}
  </label>;
}
