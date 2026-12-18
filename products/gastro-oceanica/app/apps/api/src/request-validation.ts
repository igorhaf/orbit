import {HttpException} from '@nestjs/common';

export type Payload = Record<string, unknown>;
export const fail = (message: string, code = 400): never => { throw new HttpException({ message }, code); };
export const value = (v: unknown, name: string, max = 300) => {
  if (typeof v !== 'string' || !v.trim() || v.trim().length > max) fail(`${name} inválido.`);
  return (v as string).trim();
};
export const optionalText = (v: unknown, max = 10000) => {
  if (typeof v !== 'string' || v.length > max) fail('Texto inválido.');
  return v as string;
};
export const optionalDate = (v: unknown): Date | null => {
  if (v === null || v === '') return null;
  if (typeof v !== 'string') return fail('Data inválida.');
  const date = new Date(v);
  if (Number.isNaN(date.getTime())) return fail('Data inválida.');
  return date;
};
export const uuid = (v: string) => { if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) fail('ID inválido.'); return v; };

export const positionIndex = (v: unknown, length: number) => {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > length) fail('Posição inválida.');
  return v as number;
};
export const listColors = new Set(['blue','green','yellow','orange','red','purple','pink','teal']);
