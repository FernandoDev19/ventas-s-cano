import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource, EntityManager } from 'typeorm';

export type ProductRow = {
  id: string;
  name: string;
  price: string;
  cost: string | null;
  stock: number;
  deleted_at: Date | null;
  is_supply: boolean;
  is_visible_menu: boolean;
};

export type RecipeRow = {
  id: string;
  name: string;
  selling_price: string;
  deleted_at: Date | null;
};

export type IngredientRow = {
  recipe_id: string;
  product_id: string;
  quantity: number;
};

export type ShiftRow = {
  id: string;
  opening_date: string;
  opening_time: string;
  opening_balance: string;
  closing_date: string | null;
  closing_time: string | null;
  expected_total: string | null;
  actual_total: string | null;
  difference: string | null;
  status: string;
  notes: string | null;
  summary: unknown;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
};

export type CashMovementRow = {
  id: string;
  shift_id: string;
  type: string;
  description: string;
  amount: string;
  created_at: Date;
  notes: string | null;
  method: string;
  deleted_at: Date | null;
};

export type SaleRow = {
  id: string;
  total: string;
  delivery_fee: string;
  note: string | null;
  is_debt: boolean;
  debt_amount: string | null;
  debt_date: string | null;
  payment_method: string;
  client_id: string | null;
  status: string;
  cancel_reason: string | null;
  edit_reason: string | null;
  source_order_id: string | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
};

export type SaleItemRow = {
  id: string;
  type: 'product' | 'recipe';
  product_id: string | null;
  recipe_id: string | null;
  name: string;
  quantity: number;
  price: string;
  cost: string;
};

export type SaleWithItemsRow = SaleRow & {
  client_name: string | null;
  client_phone: string | null;
  items: SaleItemRow[];
};

export type DeliveryRow = {
  id: string;
  sale_id: string;
  order_id: string | null;
  customer_name: string;
  customer_phone: string;
  address: string;
  neighborhood: string | null;
  status: string;
  courier: string | null;
  tip: string;
  collect_mode: string;
  pay_method: string | null;
  cash_given: string | null;
  dispatched_at: Date | null;
  delivered_at: Date | null;
  cash_settled: boolean;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
  total: string;
  delivery_fee: string;
  is_debt: boolean;
  sale_note: string | null;
};

const saleItemsSql = (alias = 's') => `
  COALESCE(
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', i.id,
          'type', i.type,
          'product_id', i.product_id,
          'recipe_id', i.recipe_id,
          'name', i.name,
          'quantity', i.quantity,
          'price', i.price,
          'cost', i.cost
        ) ORDER BY i.id
      )
      FROM (
        SELECT sp.id, 'product'::text AS type, sp.product_id, NULL::uuid AS recipe_id,
               p.name, sp.quantity, sp.price, sp.cost
        FROM sale_products sp
        JOIN products p ON p.id = sp.product_id
        WHERE sp.sale_id = ${alias}.id AND sp.deleted_at IS NULL
        UNION ALL
        SELECT sr.id, 'recipe'::text, NULL::uuid, sr.recipe_id,
               r.name, sr.quantity, sr.price, sr.cost
        FROM sale_recipes sr
        JOIN recipes r ON r.id = sr.recipe_id
        WHERE sr.sale_id = ${alias}.id AND sr.deleted_at IS NULL
      ) i
    ),
    '[]'::jsonb
  ) AS items
`;

const deliveryBaseSql = `
  SELECT d.id, d.sale_id, d.order_id, d.customer_name, d.customer_phone,
         d.address, d.neighborhood, d.status, d.courier, d.tip, d.collect_mode,
         d.pay_method, d.cash_given, d.dispatched_at, d.delivered_at,
         d.cash_settled, d.notes, d.created_at, d.updated_at, d.deleted_at,
         s.total, s.delivery_fee, s.is_debt, s.note AS sale_note
  FROM deliveries d
  JOIN sales s ON s.id = d.sale_id
`;

@Injectable()
export class CashierRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  // ─── Turnos ───────────────────────────────────────────────────────────

  async findOpenShift(): Promise<ShiftRow | null> {
    const rows = await this.dataSource.query<ShiftRow[]>(
      `SELECT * FROM cashier_shifts
       WHERE status = 'open' AND deleted_at IS NULL
       ORDER BY created_at DESC
       LIMIT 1`,
      [],
    );
    return rows[0] ?? null;
  }

  async findOpenShiftForUpdate(manager: EntityManager): Promise<ShiftRow | null> {
    const rows = await manager.query<ShiftRow[]>(
      `SELECT * FROM cashier_shifts
       WHERE status = 'open' AND deleted_at IS NULL
       ORDER BY created_at DESC
       LIMIT 1
       FOR UPDATE`,
      [],
    );
    return rows[0] ?? null;
  }

  async findShiftById(id: string): Promise<ShiftRow | null> {
    const rows = await this.dataSource.query<ShiftRow[]>(
      `SELECT * FROM cashier_shifts WHERE id = $1 AND deleted_at IS NULL`,
      [id],
    );
    return rows[0] ?? null;
  }

  async findShiftHistory(
    limit: number,
    date?: string | null,
  ): Promise<ShiftRow[]> {
    if (date) {
      return this.dataSource.query<ShiftRow[]>(
        `SELECT * FROM cashier_shifts
         WHERE status = 'closed' AND deleted_at IS NULL
           AND opening_date = $1::date
         ORDER BY opening_date DESC, opening_time DESC
         LIMIT $2`,
        [date, limit],
      );
    }

    return this.dataSource.query<ShiftRow[]>(
      `SELECT * FROM cashier_shifts
       WHERE status = 'closed' AND deleted_at IS NULL
       ORDER BY opening_date DESC, opening_time DESC
       LIMIT $1`,
      [limit],
    );
  }

  async lockShiftCreation(manager: EntityManager): Promise<void> {
    await manager.query(
      `SELECT pg_advisory_xact_lock(hashtext('cashier_shift_open'))`,
    );
  }

  async findShiftForUpdate(
    id: string,
    manager: EntityManager,
  ): Promise<ShiftRow | null> {
    const rows = await manager.query<ShiftRow[]>(
      `SELECT * FROM cashier_shifts WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
      [id],
    );
    return rows[0] ?? null;
  }

  async insertShift(
    manager: EntityManager,
    input: {
      id: string;
      openingDate: string;
      openingTime: string;
      openingBalance: number;
      notes: string | null;
    },
  ): Promise<ShiftRow> {
    const rows = await manager.query<ShiftRow[]>(
      `INSERT INTO cashier_shifts
         (id, opening_date, opening_time, opening_balance, status, notes, created_at, updated_at)
       VALUES ($1, $2, $3, $4, 'open', $5, now(), now())
       RETURNING *`,
      [
        input.id,
        input.openingDate,
        input.openingTime,
        input.openingBalance.toFixed(2),
        input.notes,
      ],
    );
    return rows[0];
  }

  async closeShift(
    id: string,
    manager: EntityManager,
    values: {
      closingDate: string;
      closingTime: string;
      expectedTotal: number;
      actualTotal: number;
      difference: number;
      summary: unknown;
      notes: string | null;
    },
  ): Promise<ShiftRow> {
    const rows = await manager.query<ShiftRow[]>(
      `UPDATE cashier_shifts
       SET status = 'closed',
           closing_date = $2,
           closing_time = $3,
           expected_total = $4,
           actual_total = $5,
           difference = $6,
           summary = $7::jsonb,
           notes = COALESCE($8, notes),
           updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING *`,
      [
        id,
        values.closingDate,
        values.closingTime,
        values.expectedTotal.toFixed(2),
        values.actualTotal.toFixed(2),
        values.difference.toFixed(2),
        JSON.stringify(values.summary),
        values.notes,
      ],
    );
    return rows[0];
  }

  // ─── Catálogo para ventas ─────────────────────────────────────────────

  async lockProductsByIds(
    manager: EntityManager,
    ids: string[],
  ): Promise<ProductRow[]> {
    if (ids.length === 0) return [];
    return manager.query<ProductRow[]>(
      `SELECT id, name, price, cost, stock, deleted_at, is_supply, is_visible_menu
       FROM products
       WHERE id = ANY($1::uuid[])
       FOR UPDATE`,
      [ids],
    );
  }

  async lockRecipesByIds(
    manager: EntityManager,
    ids: string[],
  ): Promise<RecipeRow[]> {
    if (ids.length === 0) return [];
    return manager.query<RecipeRow[]>(
      `SELECT id, name, selling_price, deleted_at
       FROM recipes
       WHERE id = ANY($1::uuid[])
       FOR UPDATE`,
      [ids],
    );
  }

  async findRecipeIngredients(recipeIds: string[]): Promise<IngredientRow[]> {
    if (recipeIds.length === 0) return [];
    return this.dataSource.query<IngredientRow[]>(
      `SELECT recipe_id, product_id, quantity
       FROM recipe_ingredients
       WHERE recipe_id = ANY($1::uuid[])
         AND deleted_at IS NULL`,
      [recipeIds],
    );
  }

  // ─── Ventas ───────────────────────────────────────────────────────────

  async findSaleById(id: string): Promise<SaleRow | null> {
    const rows = await this.dataSource.query<SaleRow[]>(
      `SELECT * FROM sales WHERE id = $1 AND deleted_at IS NULL`,
      [id],
    );
    return rows[0] ?? null;
  }

  async findSaleForUpdate(
    id: string,
    manager: EntityManager,
  ): Promise<SaleRow | null> {
    const rows = await manager.query<SaleRow[]>(
      `SELECT * FROM sales WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
      [id],
    );
    return rows[0] ?? null;
  }

  async findSaleByIdWithItems(id: string): Promise<SaleWithItemsRow | null> {
    const rows = await this.dataSource.query<SaleWithItemsRow[]>(
      `SELECT s.*, c.name AS client_name, c.phone AS client_phone,
              ${saleItemsSql('s')}
       FROM sales s
       LEFT JOIN clients c ON c.id = s.client_id
       WHERE s.id = $1 AND s.deleted_at IS NULL
       GROUP BY s.id, c.id
       LIMIT 1`,
      [id],
    );
    return rows[0] ?? null;
  }

  async findSales(query: {
    from?: string;
    to?: string;
    status?: 'active' | 'cancelled';
    limit: number;
    offset: number;
  }): Promise<SaleWithItemsRow[]> {
    const where: string[] = ['s.deleted_at IS NULL'];
    const params: unknown[] = [];

    if (query.from) {
      params.push(query.from);
      where.push(`s.created_at >= $${params.length}::timestamptz`);
    }
    if (query.to) {
      // from/to son fechas inclusivas por día: `to` cierra el día completo.
      if (/^\d{4}-\d{2}-\d{2}$/.test(query.to)) {
        params.push(query.to);
        where.push(
          `s.created_at < ($${params.length}::date + 1)::timestamptz`,
        );
      } else {
        params.push(query.to);
        where.push(`s.created_at <= $${params.length}::timestamptz`);
      }
    }
    if (query.status === 'active') {
      where.push(`(s.status IS NULL OR s.status <> 'cancelled')`);
    } else if (query.status === 'cancelled') {
      where.push(`s.status = 'cancelled'`);
    }

    params.push(query.limit, query.offset);

    return this.dataSource.query<SaleWithItemsRow[]>(
      `SELECT s.*, c.name AS client_name, c.phone AS client_phone,
              ${saleItemsSql('s')}
       FROM sales s
       LEFT JOIN clients c ON c.id = s.client_id
       WHERE ${where.join(' AND ')}
       GROUP BY s.id, c.id
       ORDER BY s.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );
  }

  async insertSale(
    manager: EntityManager,
    input: {
      id: string;
      total: number;
      deliveryFee: number;
      note: string | null;
      isDebt: boolean;
      debtAmount: number;
      debtDate: string | null;
      paymentMethod: string;
      clientId: string | null;
    },
  ): Promise<SaleRow> {
    const rows = await manager.query<SaleRow[]>(
      `INSERT INTO sales
         (id, total, delivery_fee, note, is_debt, debt_amount, debt_date,
          payment_method, client_id, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'active', now(), now())
       RETURNING *`,
      [
        input.id,
        input.total.toFixed(2),
        input.deliveryFee.toFixed(2),
        input.note,
        input.isDebt,
        input.debtAmount.toFixed(2),
        input.debtDate,
        input.paymentMethod,
        input.clientId,
      ],
    );
    return rows[0];
  }

  async insertSaleProduct(
    manager: EntityManager,
    input: {
      id: string;
      saleId: string;
      productId: string;
      quantity: number;
      price: number;
      cost: number;
    },
  ): Promise<void> {
    await manager.query(
      `INSERT INTO sale_products
         (id, sale_id, product_id, quantity, price, cost, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, now(), now())`,
      [
        input.id,
        input.saleId,
        input.productId,
        input.quantity,
        input.price.toFixed(2),
        input.cost.toFixed(2),
      ],
    );
  }

  async insertSaleRecipe(
    manager: EntityManager,
    input: {
      id: string;
      saleId: string;
      recipeId: string;
      quantity: number;
      price: number;
      cost: number;
    },
  ): Promise<void> {
    await manager.query(
      `INSERT INTO sale_recipes
         (id, sale_id, recipe_id, quantity, price, cost, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, now(), now())`,
      [
        input.id,
        input.saleId,
        input.recipeId,
        input.quantity,
        input.price.toFixed(2),
        input.cost.toFixed(2),
      ],
    );
  }

  async findSaleItems(saleId: string): Promise<SaleItemRow[]> {
    return this.dataSource.query<SaleItemRow[]>(
      `SELECT sp.id, 'product'::text AS type, sp.product_id, NULL::uuid AS recipe_id,
              COALESCE(p.name, 'Producto eliminado') AS name,
              sp.quantity, sp.price, sp.cost
       FROM sale_products sp
       LEFT JOIN products p ON p.id = sp.product_id
       WHERE sp.sale_id = $1 AND sp.deleted_at IS NULL
       UNION ALL
       SELECT sr.id, 'recipe'::text, NULL::uuid, sr.recipe_id,
              COALESCE(r.name, 'Receta eliminada'),
              sr.quantity, sr.price, sr.cost
       FROM sale_recipes sr
       LEFT JOIN recipes r ON r.id = sr.recipe_id
       WHERE sr.sale_id = $1 AND sr.deleted_at IS NULL`,
      [saleId],
    );
  }

  async softDeleteSaleItems(
    saleId: string,
    manager: EntityManager,
  ): Promise<void> {
    await manager.query(
      `UPDATE sale_products SET deleted_at = now(), updated_at = now()
       WHERE sale_id = $1 AND deleted_at IS NULL`,
      [saleId],
    );
    await manager.query(
      `UPDATE sale_recipes SET deleted_at = now(), updated_at = now()
       WHERE sale_id = $1 AND deleted_at IS NULL`,
      [saleId],
    );
  }

  async updateSale(
    id: string,
    manager: EntityManager,
    values: Record<string, unknown>,
  ): Promise<SaleRow> {
    const fields: string[] = [];
    const params: unknown[] = [];

    const set = (column: string, value: unknown) => {
      params.push(value);
      fields.push(`${column} = $${params.length}`);
    };

    if (values.total !== undefined) set('total', Number(values.total).toFixed(2));
    if (values.deliveryFee !== undefined)
      set('delivery_fee', Number(values.deliveryFee).toFixed(2));
    if (values.note !== undefined) set('note', values.note);
    if (values.paymentMethod !== undefined)
      set('payment_method', values.paymentMethod);
    if (values.isDebt !== undefined) set('is_debt', values.isDebt);
    if (values.debtAmount !== undefined)
      set('debt_amount', Number(values.debtAmount).toFixed(2));
    if (values.debtDate !== undefined) set('debt_date', values.debtDate);
    if (values.clientId !== undefined) set('client_id', values.clientId);
    if (values.editReason !== undefined) set('edit_reason', values.editReason);

    if (fields.length === 0) {
      const rows = await manager.query<SaleRow[]>(
        `SELECT * FROM sales WHERE id = $1 AND deleted_at IS NULL`,
        [id],
      );
      return rows[0];
    }

    params.push(id);
    const rows = await manager.query<SaleRow[]>(
      `UPDATE sales SET ${fields.join(', ')}, updated_at = now()
       WHERE id = $${params.length} AND deleted_at IS NULL
       RETURNING *`,
      params,
    );
    return rows[0];
  }

  async cancelSale(
    id: string,
    manager: EntityManager,
    reason: string,
  ): Promise<SaleRow> {
    const rows = await manager.query<SaleRow[]>(
      `UPDATE sales
       SET status = 'cancelled', cancel_reason = $2, updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL AND status <> 'cancelled'
       RETURNING *`,
      [id, reason],
    );
    return rows[0];
  }

  async markSalePaid(
    id: string,
    manager: EntityManager,
    method: string,
  ): Promise<SaleRow> {
    const rows = await manager.query<SaleRow[]>(
      `UPDATE sales
       SET is_debt = false, debt_amount = 0, payment_method = $2, updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL AND status <> 'cancelled'
       RETURNING *`,
      [id, method],
    );
    return rows[0];
  }

  async adjustProductStock(
    productId: string,
    delta: number,
    manager?: EntityManager,
  ): Promise<void> {
    const run = manager
      ? (sql: string, params: unknown[]) => manager.query(sql, params)
      : (sql: string, params: unknown[]) => this.dataSource.query(sql, params);

    await run(
      `UPDATE products SET stock = stock + $2, updated_at = now() WHERE id = $1`,
      [productId, delta],
    );
  }

  async adjustRecipeStock(
    recipeId: string,
    quantity: number,
    sign: 1 | -1,
    manager?: EntityManager,
  ): Promise<void> {
    const run = manager
      ? (sql: string, params: unknown[]) => manager.query(sql, params)
      : (sql: string, params: unknown[]) => this.dataSource.query(sql, params);

    await run(
      `UPDATE products p
       SET stock = p.stock + ($3 * ri.quantity * $2), updated_at = now()
       FROM recipe_ingredients ri
       WHERE ri.recipe_id = $1
         AND ri.deleted_at IS NULL
         AND p.id = ri.product_id`,
      [recipeId, quantity, sign],
    );
  }

  // ─── Deliveries ───────────────────────────────────────────────────────

  async findDeliveryById(id: string): Promise<DeliveryRow | null> {
    const rows = await this.dataSource.query<DeliveryRow[]>(
      `${deliveryBaseSql}
       WHERE d.id = $1 AND d.deleted_at IS NULL
       LIMIT 1`,
      [id],
    );
    return rows[0] ?? null;
  }

  async findDeliveryForUpdate(
    id: string,
    manager: EntityManager,
  ): Promise<DeliveryRow | null> {
    const rows = await manager.query<DeliveryRow[]>(
      `${deliveryBaseSql}
       WHERE d.id = $1 AND d.deleted_at IS NULL
       FOR UPDATE OF d
       LIMIT 1`,
      [id],
    );
    return rows[0] ?? null;
  }

  async findDeliveryBySaleId(saleId: string): Promise<DeliveryRow | null> {
    const rows = await this.dataSource.query<DeliveryRow[]>(
      `${deliveryBaseSql}
       WHERE d.sale_id = $1 AND d.deleted_at IS NULL AND d.status <> 'cancelado'
       LIMIT 1`,
      [saleId],
    );
    return rows[0] ?? null;
  }

  async findDeliveries(query: {
    status?: string;
    limit: number;
    offset: number;
  }): Promise<DeliveryRow[]> {
    const where: string[] = ['d.deleted_at IS NULL'];
    const params: unknown[] = [];

    if (query.status) {
      params.push(query.status);
      where.push(`d.status = $${params.length}`);
    }

    params.push(query.limit, query.offset);

    return this.dataSource.query<DeliveryRow[]>(
      `${deliveryBaseSql}
       WHERE ${where.join(' AND ')}
       ORDER BY d.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );
  }

  async insertDelivery(
    manager: EntityManager,
    input: {
      id: string;
      saleId: string;
      orderId: string | null;
      customerName: string;
      customerPhone: string;
      address: string;
      neighborhood: string | null;
      tip: number;
      collectMode: string;
      payMethod: string | null;
      cashGiven: number | null;
      notes: string | null;
    },
  ): Promise<DeliveryRow> {
    const rows = await manager.query<DeliveryRow[]>(
      `INSERT INTO deliveries
         (id, sale_id, order_id, customer_name, customer_phone, address,
          neighborhood, status, tip, collect_mode, pay_method, cash_given,
          notes, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pendiente', $8, $9, $10, $11,
               $12, now(), now())
       RETURNING *`,
      [
        input.id,
        input.saleId,
        input.orderId,
        input.customerName,
        input.customerPhone,
        input.address,
        input.neighborhood,
        input.tip.toFixed(2),
        input.collectMode,
        input.payMethod,
        input.cashGiven === null ? null : input.cashGiven.toFixed(2),
        input.notes,
      ],
    );
    return rows[0];
  }

  async dispatchDelivery(
    id: string,
    manager: EntityManager,
    courier: string,
  ): Promise<DeliveryRow> {
    const rows = await manager.query<DeliveryRow[]>(
      `UPDATE deliveries
       SET status = 'en_camino', courier = $2, dispatched_at = now(), updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL AND status = 'pendiente'
       RETURNING *`,
      [id, courier],
    );
    return rows[0];
  }

  async markDeliveryDelivered(
    id: string,
    manager: EntityManager,
    settle?: boolean,
  ): Promise<DeliveryRow> {
    const rows = await manager.query<DeliveryRow[]>(
      `UPDATE deliveries
       SET status = 'entregado',
           delivered_at = now(),
           cash_settled = COALESCE($2::boolean, cash_settled),
           updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL AND status = 'en_camino'
       RETURNING *`,
      [id, settle ?? null],
    );
    return rows[0];
  }

  async settleDelivery(
    id: string,
    manager: EntityManager,
    _method: string,
  ): Promise<DeliveryRow> {
    const rows = await manager.query<DeliveryRow[]>(
      `UPDATE deliveries
       SET cash_settled = true, updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
         AND status = 'entregado' AND cash_settled = false
       RETURNING *`,
      [id],
    );
    return rows[0];
  }

  async cancelDelivery(
    id: string,
    manager: EntityManager,
  ): Promise<DeliveryRow> {
    const rows = await manager.query<DeliveryRow[]>(
      `UPDATE deliveries
       SET status = 'cancelado', updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
         AND status IN ('pendiente', 'en_camino')
       RETURNING *`,
      [id],
    );
    return rows[0];
  }

  // ─── Movimientos de caja ──────────────────────────────────────────────

  async insertMovement(
    manager: EntityManager,
    input: {
      id: string;
      shiftId: string;
      type: string;
      description: string;
      amount: number;
      notes: string | null;
      method: string;
    },
  ): Promise<CashMovementRow> {
    const rows = await manager.query<CashMovementRow[]>(
      `INSERT INTO cash_movements
         (id, shift_id, type, description, amount, notes, method, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, now(), now())
       RETURNING *`,
      [
        input.id,
        input.shiftId,
        input.type,
        input.description,
        input.amount.toFixed(2),
        input.notes,
        input.method,
      ],
    );
    return rows[0];
  }

  async findMovementById(id: string): Promise<CashMovementRow | null> {
    const rows = await this.dataSource.query<CashMovementRow[]>(
      `SELECT * FROM cash_movements WHERE id = $1 AND deleted_at IS NULL`,
      [id],
    );
    return rows[0] ?? null;
  }

  async findMovementsByShift(
    shiftId: string,
    limit: number,
    offset: number,
  ): Promise<CashMovementRow[]> {
    return this.dataSource.query<CashMovementRow[]>(
      `SELECT * FROM cash_movements
       WHERE shift_id = $1 AND deleted_at IS NULL
       ORDER BY created_at ASC, id ASC
       LIMIT $2 OFFSET $3`,
      [shiftId, limit, offset],
    );
  }

  // ─── Totales de turno ─────────────────────────────────────────────────

  async sumSalesForRange(startISO: string, endISO: string) {
    const rows = await this.dataSource.query<
      Array<{
        gross: string;
        fiado: string;
        route: string;
        cash: string;
        nequi: string;
        other: string;
      }>
    >(
      `SELECT
         COALESCE(SUM(total), 0) AS gross,
         COALESCE(SUM(CASE WHEN is_debt AND LOWER(payment_method) <> 'contraentrega'
           THEN COALESCE(debt_amount, 0) ELSE 0 END), 0) AS fiado,
         COALESCE(SUM(CASE WHEN LOWER(payment_method) = 'contraentrega'
           THEN COALESCE(debt_amount, 0) ELSE 0 END), 0) AS route,
         COALESCE(SUM(CASE WHEN LOWER(payment_method) IN ('cash', 'efectivo')
           THEN total - CASE WHEN is_debt THEN COALESCE(debt_amount, 0) ELSE 0 END
           ELSE 0 END), 0) AS cash,
         COALESCE(SUM(CASE WHEN LOWER(payment_method) = 'nequi'
           THEN total - CASE WHEN is_debt THEN COALESCE(debt_amount, 0) ELSE 0 END
           ELSE 0 END), 0) AS nequi,
         COALESCE(SUM(CASE WHEN LOWER(payment_method) NOT IN ('cash', 'efectivo', 'nequi', 'deuda')
           THEN total - CASE WHEN is_debt THEN COALESCE(debt_amount, 0) ELSE 0 END
           ELSE 0 END), 0) AS other
       FROM sales
       WHERE (status IS NULL OR status <> 'cancelled')
         AND deleted_at IS NULL
         AND created_at BETWEEN $1 AND $2`,
      [startISO, endISO],
    );
    return rows[0];
  }

  async sumExpensesForShift(
    shiftId: string,
    startISO: string,
    endISO: string,
  ) {
    const rows = await this.dataSource.query<
      Array<{ cash: string; nequi: string; other: string }>
    >(
      `SELECT
         COALESCE(SUM(CASE WHEN LOWER(COALESCE(payment_method, 'efectivo')) IN ('efectivo', 'cash')
           THEN amount END), 0) AS cash,
         COALESCE(SUM(CASE WHEN LOWER(payment_method) = 'nequi'
           THEN amount END), 0) AS nequi,
         COALESCE(SUM(CASE WHEN LOWER(COALESCE(payment_method, 'efectivo'))
           NOT IN ('efectivo', 'cash', 'nequi', 'consumo')
           THEN amount END), 0) AS other
       FROM expenses
       WHERE deleted_at IS NULL
         AND is_paid = 1
         AND COALESCE(kind, 'operativo') <> 'consumo'
         AND (shift_id = $1 OR (shift_id IS NULL AND updated_at BETWEEN $2 AND $3))`,
      [shiftId, startISO, endISO],
    );
    return rows[0];
  }

  async sumMovementsForShift(shiftId: string) {
    const rows = await this.dataSource.query<
      Array<{ cash: string; nequi: string }>
    >(
      `SELECT
         COALESCE(SUM(CASE
           WHEN method = 'efectivo' AND type = 'entry' THEN amount
           WHEN method = 'efectivo' AND type = 'exit' THEN -amount
           ELSE 0 END), 0) AS cash,
         COALESCE(SUM(CASE
           WHEN method = 'nequi' AND type = 'entry' THEN amount
           WHEN method = 'nequi' AND type = 'exit' THEN -amount
           ELSE 0 END), 0) AS nequi
       FROM cash_movements
       WHERE shift_id = $1 AND deleted_at IS NULL`,
      [shiftId],
    );
    return rows[0];
  }
}