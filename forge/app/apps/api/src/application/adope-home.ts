import { InvalidInput } from '../domain/adope';
import { MissingRecord } from './adope';
import {
  type HomeArea,
  type JsonRecord,
  isRecord,
  validateArea,
  sectionContent,
  applySection,
} from '../domain/adope-home';
import type { HomeRepository } from '../ports/adope-home';
export class RevisionConflict extends Error {}
export class MissingActor extends Error {}
export class HomeEditor {
  constructor(private store: HomeRepository) {}
  private async entry() {
    const row = await this.store.entry();
    if (!row) throw new MissingRecord('Página inicial ainda não foi criada no CMS.');
    return row;
  }
  async get(area: HomeArea) {
    const entry = await this.entry();
    let bundle: JsonRecord;
    try {
      bundle = JSON.parse(entry.content) as JsonRecord;
    } catch {
      throw new RevisionConflict('O conteúdo da home precisa ser reparado antes da edição.');
    }
    const value = sectionContent(bundle, area);
    if (area === 'assets') await this.publicizeMedia(value);
    return { revision: entry.revision, value };
  }
  private async publicizeMedia(value: JsonRecord) {
    const media = value.media as JsonRecord;
    const ids = new Map<string, ReturnType<HomeRepository['mediaId']>>();
    const normalize = async (asset: unknown) => {
      if (!isRecord(asset) || typeof asset.src !== 'string' || !asset.src.startsWith('data:image/')) return;
      if (asset.src.length > 12000000)
        throw new RevisionConflict('Uma imagem da home excede o limite de mídia aceito.');
      const pending = ids.get(asset.src) ?? this.store.mediaId(asset.src);
      ids.set(asset.src, pending);
      const row = await pending;
      if (!row) throw new RevisionConflict('Uma imagem da home não está registrada na biblioteca de mídia.');
      asset.src = `/api/public/adope/media/${row.id}`;
    };
    await Promise.all([
      normalize(media.logo),
      normalize(media.hero),
      normalize(media.membership),
      ...(Array.isArray(media.courses) ? media.courses.map(normalize) : []),
      ...(isRecord(media.articles) ? Object.values(media.articles).map(normalize) : []),
    ]);
  }
  async library() {
    const rows = await this.store.library();
    return rows.map((row) => ({
      ...row,
      url: row.url.startsWith('data:image/') ? `/api/public/adope/media/${row.id}` : row.url,
    }));
  }
  async image(id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const row = await this.store.image(id);
    const match = row?.url.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
    return match ? { mime: match[1], data: Buffer.from(match[2], 'base64') } : null;
  }
  async update(area: HomeArea, body: JsonRecord, actor?: string) {
    if (!Number.isInteger(body.expectedRevision) || Number(body.expectedRevision) < 1)
      throw new InvalidInput('Informe a versão atual do conteúdo.');
    const value = validateArea(area, body.value);
    if (!actor) throw new MissingActor('Sessão inválida.');
    return this.store.edit(actor, (prior) => {
      if (!prior) throw new MissingRecord('Página inicial ainda não foi criada no CMS.');
      if (prior.revision !== Number(body.expectedRevision))
        throw new RevisionConflict('A página foi alterada por outra sessão. Recarregue a seção antes de salvar.');
      const bundle = JSON.parse(prior.content) as JsonRecord;
      applySection(bundle, area, value);

      return { content: JSON.stringify(bundle), value: sectionContent(bundle, area) };
    });
  }
}
