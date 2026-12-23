import { inventoryRules, type ProductInput, type MovementInput } from '../domain/gastro-inventory';
import type { InventoryContext, InventoryStore } from '../ports/gastro-inventory';
export class InventoryUseCases {
  private readonly rules: ReturnType<typeof inventoryRules>;
  constructor(
    private readonly store: InventoryStore,
    private readonly context: InventoryContext,
  ) {
    this.rules = inventoryRules(context.fail);
  }
  private async workspace(user: string, workspaceId: string, write = false) {
    this.context.id(workspaceId);
    if (!this.context.enabled()) this.context.fail('O plugin de estoque ou uma dependência está desativado.', 409);
    await this.context.require(user, write, workspaceId);
    if (!(await this.store.active(workspaceId))) this.context.fail('Workspace não encontrado ou arquivado.', 404);
  }
  private async authorizeProduct(productId: string, user: string, write: boolean) {
    this.context.id(productId);
    const initial = await this.store.owner(productId);
    if (!initial) return this.context.fail('Produto não encontrado.', 404);
    await this.workspace(user, initial.workspace_id, write);
    return initial.workspace_id;
  }
  private fields(input: ProductInput) {
    const name = this.rules.cleanText(input.name, 'Produto', 120)!;
    const unit = this.rules.cleanText(input.unit, 'Unidade', 40)!;
    const code = this.rules.cleanText(input.code, 'Código', 32, false);
    if (input.tracks_lots !== undefined && typeof input.tracks_lots !== 'boolean')
      this.context.fail('Controle por lote inválido.');

    return { code, name, unit };
  }
  async products(
    workspaceId: string,
    user: string,
    availability = 'all',
    expiry = 'all',
    rawSearch: string | undefined = '',
  ) {
    await this.workspace(user, workspaceId);
    if (!['all', 'available', 'empty', 'low'].includes(availability) || !['all', 'expired', '30days'].includes(expiry))
      this.context.fail('Filtro de estoque inválido.');
    const search = this.rules.cleanText(rawSearch, 'Busca', 100, false) || '';
    return this.store.products(workspaceId, availability, expiry, search);
  }
  async createProduct(workspaceId: string, user: string, input: ProductInput) {
    await this.workspace(user, workspaceId, true);
    const fields = this.fields(input);
    const minimum = this.rules.inventoryMinimum(input.minimum);
    const row = await this.store.create(
      workspaceId,
      { ...fields, minimum, tracksLots: input.tracks_lots === true },
      user,
    );
    await this.context.audit(user, 'gastro_inventory.product.created', String(row?.id));
    return row;
  }
  async updateProduct(productId: string, user: string, input: ProductInput) {
    const workspaceId = await this.authorizeProduct(productId, user, true);
    const fields = this.fields(input);
    const row = await this.store.transaction(async (tx) => {
      const product = await tx.lockProduct(productId, workspaceId);
      if (!product) return this.context.fail('Produto não encontrado.', 404);
      const minimum = this.rules.inventoryMinimum(input.minimum, Number(product.minimum));
      const tracksLots = input.tracks_lots === undefined ? product.tracks_lots : input.tracks_lots === true;
      if (tracksLots !== product.tracks_lots || fields.unit !== product.unit) {
        const hasHistory = await tx.history(productId);
        if (tracksLots !== product.tracks_lots && (hasHistory || Number(product.current_balance) !== 0))
          this.context.fail('O controle por lote não pode mudar depois do primeiro movimento.', 409);
        if (hasHistory && fields.unit !== product.unit)
          this.context.fail('A unidade não pode mudar depois do primeiro movimento.', 409);
      }

      return tx.update(productId, { ...fields, minimum, tracksLots }, user);
    });
    await this.context.audit(user, 'gastro_inventory.product.updated', productId);
    return row;
  }
  async archiveProduct(productId: string, user: string) {
    const workspaceId = await this.authorizeProduct(productId, user, true);
    await this.store.transaction(async (tx) => {
      const product = await tx.lockProduct(productId, workspaceId);
      if (!product) return this.context.fail('Produto não encontrado.', 404);
      if (Number(product.current_balance) !== 0) this.context.fail('Zere o saldo antes de arquivar o produto.', 409);
      await tx.archive(productId, user);
    });
    await this.context.audit(user, 'gastro_inventory.product.archived', productId);
    return { id: productId, archived: true };
  }

  async lots(productId: string, user: string) {
    await this.authorizeProduct(productId, user, false);
    return this.store.lots(productId);
  }
  async movements(workspaceId: string, user: string, direction = 'all', limit = 100) {
    await this.workspace(user, workspaceId);
    if (!['all', 'entry', 'exit'].includes(direction) || !Number.isInteger(limit) || limit < 1 || limit > 500)
      this.context.fail('Filtro de histórico inválido.');
    return this.store.movements(workspaceId, direction, limit);
  }
  async move(workspaceId: string, user: string, input: MovementInput) {
    await this.workspace(user, workspaceId, true);

    const { command, operationKey } = this.rules.parseMovement(input);
    const { productId, direction, quantity, lotCode, expiresOn } = command;
    const requestHash = this.context.fingerprint(command);
    const result = await this.store.transaction(async (tx) => {
      const previous = await tx.lockOperation(workspaceId, operationKey);
      if (previous) {
        if (previous.request_hash !== requestHash)
          this.context.fail('A chave da operação já foi usada para outro movimento.', 409);
        return { movement: previous, replayed: true };
      }
      const product = await tx.lockProduct(productId, workspaceId);
      if (!product) return this.context.fail('Produto não encontrado neste workspace.', 404);
      this.rules.validateBalance(product, command);
      let lotId = command.lotId;
      if (direction === 'entry' && lotCode) {
        const existing = await tx.lockLot(productId, lotCode);
        if (existing && String(existing.expires_on || '') !== String(expiresOn || ''))
          this.context.fail('O código do lote já existe com outra validade.', 409);
        lotId = existing?.id ?? (await tx.createLot(productId, lotCode, expiresOn));
      }
      if (direction === 'exit' && lotId) {
        const lot = await tx.lockExitLot(productId, lotId);
        if (!lot) return this.context.fail('Lote não pertence a este produto.', 404);
        if (Number(lot.current_balance) < quantity) this.context.fail('Saldo insuficiente no lote selecionado.', 400);
      }
      if (lotId) await tx.adjustLot(lotId, direction === 'entry' ? quantity : -quantity);
      const movement = await tx.record({
        workspaceId,
        productId,
        lotId,
        direction,
        quantity,
        product,
        operationKey,
        requestHash,
        user,
      });
      return { movement, replayed: false };
    });
    if (result.replayed) return { ...result.movement, replayed: true };
    const { movement } = result;
    await this.context.audit(user, `gastro_inventory.${direction}`, movement.id);
    return movement;
  }
}
