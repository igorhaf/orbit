const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export type InventoryDirection = 'entry' | 'exit';
export type ProductInput = { code?: unknown; name?: unknown; unit?: unknown; minimum?: unknown; tracks_lots?: unknown };
export type MovementInput = {
  product_id?: unknown;
  direction?: unknown;
  quantity?: unknown;
  operation_key?: unknown;
  lot_id?: unknown;
  lot_code?: unknown;
  expires_on?: unknown;
};

export type Reject = (message: string, status?: number) => never;
export type ProductState = {
  unit: string;
  tracks_lots: boolean;
  minimum: number;
  current_balance: number;
  name: string;
  code: string | null;
};
export function inventoryRules(fail: Reject) {
  const cleanText = (value: unknown, label: string, max: number, required = true) => {
    if (value === undefined || value === null || value === '') {
      if (!required) return null;
      return fail(`${label} é obrigatório.`);
    }
    if (typeof value !== 'string' || value.trim().length < 1 || value.trim().length > max)
      return fail(`${label} inválido.`);
    return value.trim();
  };
  const validDate = (value: unknown) => {
    if (value === undefined || value === null || value === '') return null;
    if (
      typeof value !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(`${value}T00:00:00Z`)) ||
      new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value
    )
      return fail('Validade inválida.');
    return value;
  };
  function inventoryMinimum(value: unknown, fallback = 0) {
    if (value === undefined || value === null || value === '') return fallback;
    const parsed =
      typeof value === 'number'
        ? value
        : typeof value === 'string' && /^\d+$/.test(value.trim())
          ? Number(value.trim())
          : NaN;
    if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > 2147483647) return fail('Estoque mínimo inválido.');
    return parsed;
  }

  function parseMovement(input: MovementInput) {
    if (typeof input.product_id !== 'string' || !uuid.test(input.product_id)) fail('Produto inválido.');
    const productId = input.product_id as string;
    if (input.direction !== 'entry' && input.direction !== 'exit') fail('Tipo de movimentação inválido.');
    const direction = input.direction as InventoryDirection;
    if (!Number.isSafeInteger(input.quantity) || Number(input.quantity) < 1 || Number(input.quantity) > 2147483647)
      fail('A quantidade deve ser um inteiro entre 1 e 2147483647.');
    if (typeof input.operation_key !== 'string' || !uuid.test(input.operation_key)) fail('Chave da operação inválida.');
    const quantity = Number(input.quantity);
    const lotCode = direction === 'entry' ? cleanText(input.lot_code, 'Lote', 80, false) : null;
    const expiresOn = direction === 'entry' ? validDate(input.expires_on) : null;
    const lotId = direction === 'exit' && input.lot_id ? String(input.lot_id) : null;
    if (lotId && !uuid.test(lotId)) fail('Lote inválido.');
    if (
      (direction === 'exit' && input.lot_code !== undefined) ||
      (direction === 'exit' && input.expires_on !== undefined)
    )
      fail('A validade e o código do lote só se informam na entrada.');
    const command = { productId, direction, quantity, lotId, lotCode, expiresOn };

    return { command, operationKey: input.operation_key as string };
  }
  function validateBalance(product: ProductState, command: ReturnType<typeof parseMovement>['command']) {
    const { direction, quantity, lotCode, lotId, expiresOn } = command;
    if (product.tracks_lots && direction === 'entry' && !lotCode) fail('Informe o lote para este produto.');
    if (product.tracks_lots && direction === 'exit' && !lotId) fail('Selecione um lote para este produto.');
    if (!product.tracks_lots && (lotId || lotCode || expiresOn)) fail('Este produto não controla lotes.');
    if (direction === 'entry' && Number(product.current_balance) > 2147483647 - quantity)
      fail('Saldo máximo excedido.', 409);
    if (direction === 'exit' && Number(product.current_balance) < quantity)
      fail('Saldo insuficiente para esta saída.', 400);
  }
  return { inventoryMinimum, cleanText, parseMovement, validateBalance };
}
