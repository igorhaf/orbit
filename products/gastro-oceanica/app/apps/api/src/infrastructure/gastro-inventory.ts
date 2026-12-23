import type { PoolClient } from 'pg';
import type { Db } from '../db';
import type { Fields, InventoryStore, InventoryTransaction } from '../ports/gastro-inventory';
export class InventoryRepository implements InventoryStore {
  constructor(
    private readonly db: Db,
    private readonly reject: import('../domain/gastro-inventory').Reject,
  ) {}
  private async writeProduct<T>(persist: () => Promise<T>) {
    try {
      return await persist();
    } catch (error) {
      if ((error as { code?: string }).code === '23505')
        return this.reject('Já existe produto com este código neste workspace.', 409);
      throw error;
    }
  }
  async active(workspaceId: string) {
    return Boolean(await this.db.one('SELECT id FROM workspaces WHERE id=$1 AND archived_at IS NULL', [workspaceId]));
  }
  owner(productId: string) {
    return this.db.one<{ workspace_id: string }>(
      'SELECT workspace_id FROM gastro_inventory_products WHERE id=$1 AND archived_at IS NULL',
      [productId],
    );
  }
  products(workspaceId: string, availability: string, expiry: string, search: string) {
    return this.db.query(
      `SELECT p.id,p.workspace_id,p.code,p.name,p.unit,p.minimum,p.tracks_lots,p.current_balance,p.archived_at,
        COALESCE(SUM(l.current_balance),0)::int AS lot_balance,
        MIN(l.expires_on) FILTER (WHERE l.current_balance>0) AS next_expiry,
        COUNT(*) FILTER (WHERE l.current_balance>0 AND l.expires_on<CURRENT_DATE)::int AS expired_lots,
        COUNT(*) FILTER (WHERE l.current_balance>0 AND l.expires_on>=CURRENT_DATE AND l.expires_on<CURRENT_DATE+30)::int AS expiring_lots
      FROM gastro_inventory_products p LEFT JOIN gastro_inventory_lots l ON l.product_id=p.id
      WHERE p.workspace_id=$1 AND p.archived_at IS NULL
        AND ($2='all' OR ($2='available' AND p.current_balance>0) OR ($2='empty' AND p.current_balance=0)
          OR ($2='low' AND p.minimum>0 AND p.current_balance<=p.minimum))
        AND ($3='all' OR ($3='expired' AND EXISTS(SELECT 1 FROM gastro_inventory_lots el WHERE el.product_id=p.id AND el.current_balance>0 AND el.expires_on<CURRENT_DATE))
          OR ($3='30days' AND EXISTS(SELECT 1 FROM gastro_inventory_lots el WHERE el.product_id=p.id AND el.current_balance>0 AND el.expires_on>=CURRENT_DATE AND el.expires_on<CURRENT_DATE+30)))
        AND ($4='' OR position(lower($4) in lower(p.name))>0 OR position(lower($4) in lower(COALESCE(p.code,'')))>0)
      GROUP BY p.id ORDER BY p.name,p.id`,
      [workspaceId, availability, expiry, search],
    );
  }

  create(workspaceId: string, { code, name, unit, minimum, tracksLots }: Fields, user: string) {
    return this.writeProduct(() =>
      this.db.one(
        `INSERT INTO gastro_inventory_products(workspace_id,code,name,unit,minimum,tracks_lots,created_by,updated_by)
        VALUES($1,$2,$3,$4,$5,$6,$7,$7) RETURNING *`,
        [workspaceId, code, name, unit, minimum, tracksLots, user],
      ),
    );
  }
  lots(productId: string) {
    return this.db.query(
      'SELECT id,product_id,code,expires_on,current_balance FROM gastro_inventory_lots WHERE product_id=$1 ORDER BY expires_on NULLS LAST,code,id',
      [productId],
    );
  }

  movements(workspaceId: string, direction: string, limit: number) {
    return this.db.query(
      `SELECT m.id,m.product_id,m.lot_id,m.direction,m.quantity,m.actor_id,m.created_at,
        m.product_name_snapshot AS product_name,m.product_code_snapshot AS product_code,m.unit_snapshot AS unit,l.code AS lot_code,l.expires_on,u.name AS actor_name
      FROM gastro_inventory_movements m
      LEFT JOIN gastro_inventory_lots l ON l.id=m.lot_id JOIN users u ON u.id=m.actor_id
      WHERE m.workspace_id=$1 AND ($2='all' OR m.direction=$2)
      ORDER BY m.created_at DESC,m.id DESC LIMIT $3`,
      [workspaceId, direction, limit],
    );
  }

  async transaction<T>(run: (tx: InventoryTransaction) => Promise<T>) {
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await run(transaction(client, this.writeProduct.bind(this)));
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }
}
function transaction(
  client: PoolClient,
  writeProduct: <T>(persist: () => Promise<T>) => Promise<T>,
): InventoryTransaction {
  return {
    async lockProduct(productId, workspaceId) {
      return (
        await client.query(
          'SELECT minimum,code,name,unit,tracks_lots,current_balance FROM gastro_inventory_products WHERE id=$1 AND workspace_id=$2 AND archived_at IS NULL FOR UPDATE',
          [productId, workspaceId],
        )
      ).rows[0];
    },
    async history(productId) {
      const history = (
        await client.query('SELECT EXISTS(SELECT 1 FROM gastro_inventory_movements WHERE product_id=$1) AS exists', [
          productId,
        ])
      ).rows[0];
      return history.exists;
    },
    async update(productId, { code, name, unit, minimum, tracksLots }, user) {
      return writeProduct(
        async () =>
          (
            await client.query(
              'UPDATE gastro_inventory_products SET code=$2,name=$3,unit=$4,minimum=$5,tracks_lots=$6,updated_by=$7,updated_at=now() WHERE id=$1 RETURNING *',
              [productId, code, name, unit, minimum, tracksLots, user],
            )
          ).rows[0],
      );
    },
    async archive(productId, user) {
      await client.query(
        'UPDATE gastro_inventory_products SET archived_at=now(),updated_by=$2,updated_at=now() WHERE id=$1',
        [productId, user],
      );
    },
    async lockOperation(workspaceId, key) {
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
        `${workspaceId}:${key}`.toLowerCase(),
      ]);
      return (
        await client.query('SELECT * FROM gastro_inventory_movements WHERE workspace_id=$1 AND operation_key=$2', [
          workspaceId,
          key,
        ])
      ).rows[0];
    },
    async lockLot(productId, lotCode) {
      return (
        await client.query(
          `SELECT id,to_char(expires_on,'YYYY-MM-DD') AS expires_on FROM gastro_inventory_lots WHERE product_id=$1 AND code=$2 FOR UPDATE`,
          [productId, lotCode],
        )
      ).rows[0];
    },
    async createLot(productId, lotCode, expiresOn) {
      return (
        await client.query(
          'INSERT INTO gastro_inventory_lots(product_id,code,expires_on) VALUES($1,$2,$3) RETURNING id',
          [productId, lotCode, expiresOn],
        )
      ).rows[0].id;
    },
    async lockExitLot(productId, lotId) {
      return (
        await client.query(
          'SELECT id,current_balance FROM gastro_inventory_lots WHERE id=$1 AND product_id=$2 FOR UPDATE',
          [lotId, productId],
        )
      ).rows[0];
    },
    async adjustLot(lotId, delta) {
      await client.query('UPDATE gastro_inventory_lots SET current_balance=current_balance+$2 WHERE id=$1', [
        lotId,
        delta,
      ]);
    },
    async record({ workspaceId, productId, lotId, direction, quantity, product, operationKey, requestHash, user }) {
      await client.query(
        'UPDATE gastro_inventory_products SET current_balance=current_balance+$2,updated_by=$3,updated_at=now() WHERE id=$1',
        [productId, direction === 'entry' ? quantity : -quantity, user],
      );
      return (
        await client.query(
          `INSERT INTO gastro_inventory_movements(workspace_id,product_id,lot_id,direction,quantity,product_name_snapshot,product_code_snapshot,unit_snapshot,operation_key,request_hash,actor_id)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
          [
            workspaceId,
            productId,
            lotId,
            direction,
            quantity,
            product.name,
            product.code,
            product.unit,
            operationKey,
            requestHash,
            user,
          ],
        )
      ).rows[0];
    },
  };
}
