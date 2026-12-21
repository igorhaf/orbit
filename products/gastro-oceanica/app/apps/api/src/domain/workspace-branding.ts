import {isIP} from 'node:net';
import {domainToASCII} from 'node:url';
import type {BrandingRow,BrandingInput,BrandingChanges,BrandingReject} from '../ports/workspace-branding';

function relativeLuminance(hex: string): number {
  const channels = hex.slice(1).match(/.{2}/g)!.map(part => parseInt(part, 16) / 255)
    .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function color(value: unknown, field: string, background: string,reject:BrandingReject): string {
  if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) return reject(`${field} deve ser uma cor hexadecimal no formato #RRGGBB.`, 400);
  const normalized = value.toLowerCase();
  const luminances = [relativeLuminance(normalized), relativeLuminance(background)].sort((a, b) => b - a);
  const contrast = (luminances[0] + 0.05) / (luminances[1] + 0.05);
  if (contrast < 4.5) return reject(`${field} precisa oferecer contraste mínimo de 4,5:1 sobre ${background === '#ffffff' ? 'texto branco' : 'a superfície escura #1d2125'}.`, 400);
  return normalized;
}

function hostname(value: unknown,reject:BrandingReject): string | null {
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || value.length > 253 || /[/:?#@\s]/.test(value)) return reject('Informe somente um domínio válido, sem protocolo ou caminho.', 400);
  const host = domainToASCII(value.replace(/\.$/, '').toLowerCase());
  if (!host || host.length > 253 || host.includes('..') || !host.includes('.') || host === 'localhost' ||
      host.split('.').some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) ||
      /^\d+(?:\.\d+){3}$/.test(host) || host.endsWith('.local')) return reject('Informe um hostname público válido.', 400);
  return host;
}

function safeLogo(value: unknown,reject:BrandingReject): string | null {
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || value.length > 2048) return reject('A URL do logo excede o limite permitido.', 400);
  let parsed: URL;
  try { parsed = new URL(value); } catch { return reject('O logo deve usar uma URL HTTPS pública.', 400); }
  const host = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  const reservedSuffixes = ['.localhost', '.local', '.internal', '.test', '.example', '.invalid', '.onion'];
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || isIP(host) !== 0 || !host.includes('.') ||
      host === 'localhost' || reservedSuffixes.some(suffix => host.endsWith(suffix))) return reject('O logo deve usar uma URL HTTPS pública.', 400);
  return parsed.toString();
}

export function validateWorkspaceBranding(body:BrandingInput,reject:BrandingReject):BrandingChanges {
    const allowed = ['public_name', 'logo_url', 'primary_color', 'accent_color', 'custom_domain'];
    if (Object.keys(body).some(key => !allowed.includes(key))) return reject('Campo de identidade visual inválido.', 400);
    let publicName: string | null = null;
    if (body.public_name !== undefined && body.public_name !== null && body.public_name !== '') {
      if (typeof body.public_name !== 'string' || !body.public_name.trim() || body.public_name.trim().length > 100) return reject('Informe um nome público de 1 a 100 caracteres.', 400);
      publicName = body.public_name.trim();
    }
    const logo = body.logo_url === undefined ? null : safeLogo(body.logo_url,reject);
    const primary = body.primary_color === undefined ? null : color(body.primary_color, 'A cor principal', '#ffffff',reject);
    const accent = body.accent_color === undefined ? null : color(body.accent_color, 'A cor de destaque', '#1d2125',reject);
    const nextDomain = body.custom_domain === undefined ? undefined : hostname(body.custom_domain,reject);
    return {publicName,logo,primary,accent,nextDomain,hasPublicName:body.public_name!==undefined,hasLogo:body.logo_url!==undefined};
}

export function workspaceBrandingAdminView(row: BrandingRow) {
    return { workspace_id: row.workspace_id, public_name: row.public_name, logo_url: row.logo_url,
      primary_color: row.primary_color, accent_color: row.accent_color, custom_domain: row.custom_domain,
      domain_verified: Boolean(row.domain_verified_at),
      verification_record: row.custom_domain && row.domain_verification_token ? { type: 'TXT', name: `_orbit-verification.${row.custom_domain}`, value: `orbit-domain-verification=${row.domain_verification_token}` } : null };
  }

export function workspaceBrandingHost(header:string|undefined){
    const rawHost = (header || '').split(',')[0].trim().replace(/^\[|\]$/g, '').replace(/:\d+$/, '');
    const host = domainToASCII(rawHost.toLowerCase());
    if (!host || !host.includes('.')) return null;
    return host;
}
