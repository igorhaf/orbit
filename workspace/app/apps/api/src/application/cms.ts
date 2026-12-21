import type { CmsFailure, CmsStore, EntryInput } from '../ports/cms';
import { cmsRules } from '../domain/cms';

export class CmsCases {
  private rules: ReturnType<typeof cmsRules>;
  constructor(
    private store: CmsStore,
    private fail: CmsFailure,
  ) {
    this.rules = cmsRules(fail);
  }
  list(kind?: string) {
    if (kind && !['page', 'post'].includes(kind)) return this.fail('Tipo de conteúdo inválido.');
    return this.store.list(kind);
  }
  async get(entryId: string) {
    return (await this.store.get(this.rules.id(entryId))) || this.fail('Conteúdo não encontrado.', 404);
  }
  async save(actor: string, input: EntryInput, entryId?: string) {
    const entry = this.rules.entry(input);
    if (!(await this.store.hasTemplate(entry.templateSlug))) return this.fail('Template não encontrado.', 404);
    return (
      (await this.store.save(actor, entry, entryId ? this.rules.id(entryId) : undefined)) ||
      this.fail('Conteúdo não encontrado.', 404)
    );
  }
  async remove(entryId: string) {
    if (!(await this.store.archive(this.rules.id(entryId)))) return this.fail('Conteúdo não encontrado.', 404);
    return { ok: true };
  }
  published(slug: string) {
    return this.store
      .published(this.rules.clean(slug, 'Slug', 180, true))
      .then((row) => row || this.fail('Página não encontrada.', 404));
  }
  revisions(entryId: string) {
    return this.store.revisions(this.rules.id(entryId));
  }
  async media(actor: string, body: Record<string, unknown>) {
    const { name, source, mime, alt } = this.rules.media(body);
    return this.store.media(actor, name, source, mime, alt);
  }
  listMedia() {
    return this.store.listMedia();
  }
  async taxonomy(body: Record<string, unknown>) {
    const { name, slug, type } = this.rules.taxonomy(body);
    return this.store.taxonomy(name, slug, type);
  }
  listTaxonomy() {
    return this.store.listTaxonomy();
  }
  async menu(body: Record<string, unknown>) {
    const { name, location } = this.rules.menu(body);
    return this.store.menu(name, location);
  }
  listMenus() {
    return this.store.listMenus();
  }
  publicMenu(location: string) {
    return this.store.publicMenu(this.rules.clean(location, 'Local', 80, true)).then((row) => row?.items || []);
  }
  async menuItem(menuId: string, body: Record<string, unknown>) {
    const { label, url, position } = this.rules.menuItem(body);
    return this.store.menuItem(this.rules.id(menuId), label, url, position);
  }
  templates() {
    return this.store.templates();
  }
  async saveTemplate(body: Record<string, unknown>) {
    const { name, slug, layout } = this.rules.saveTemplate(body);
    return this.store.saveTemplate(name, slug, layout);
  }
}
