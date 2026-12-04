import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import type { DataSource, EntityManager } from 'typeorm';
import { Client } from '../entities/client.entity.js';
import { Order } from '../entities/order.entity.js';
import { OrderItem } from '../entities/order-item.entity.js';
import { TableNotFoundException } from '../errors.js';

export type CategoryRow = { id: string; name: string };

export type MenuItemRow = {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  price: string;
  stock: number;
  category_id: string;
  is_recipe: boolean;
};

export type PopularItemRow = {
  item_id: string;
  is_recipe: boolean;
};

export type OrderSourceRow = {
  id: string;
  price: string;
  stock: number;
};

export type OrderStatusRow = {
  order_number: string | null;
  status: string;
  cashier_status: string | null;
  delivery_type: string;
  total_price: string;
  created_at: Date;
};

export type OrderItemRow = {
  id: string;
  product_id: string | null;
  recipe_id: string | null;
  quantity: number;
  price_at_time: number;
  products: { name: string } | null;
  recipes: { name: string } | null;
};

export type OrderRow = {
  id: string;
  order_number: string | null;
  client_id: string | null;
  customer_name: string;
  customer_phone: string;
  delivery_type: string;
  delivery_address: string | null;
  comments: string | null;
  total_price: string;
  status: string;
  kitchen_status: string;
  cashier_status: string | null;
  created_at: Date;
  table_id: number | null;
  origin: string;
};

export type OrderListItemRow = OrderRow & { order_items: OrderItemRow[] };

export type TableRow = {
  id: number;
  number_mesa: number;
  status: string;
  created_at: Date | null;
};

export type CreateOrderLine = {
  productId: string | null;
  recipeId: string | null;
  quantity: number;
  price: string;
};

export type CreateOrderInput = {
  id: string;
  clientId: string | null;
  tableNumber: number | null;
  customerName: string;
  customerPhone: string;
  deliveryType: string;
  deliveryAddress: string | null;
  comments: string | null;
  origin: 'caja' | 'qr_cliente';
  lines: CreateOrderLine[];
  totalPrice: string;
};

@Injectable()
export class MenuRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async findCategories(): Promise<CategoryRow[]> {
    return this.dataSource.query<CategoryRow[]>(
      `SELECT c.id, c.name
       FROM categories c
       WHERE c.deleted_at IS NULL
         AND (
           EXISTS (
             SELECT 1
             FROM products p
             WHERE p.category_id = c.id
               AND p.deleted_at IS NULL
               AND p.is_visible_menu IS TRUE
           )
           OR EXISTS (
             SELECT 1
             FROM recipes r
             WHERE r.category_id = c.id
               AND r.deleted_at IS NULL
           )
         )
       ORDER BY c.name ASC`,
      [],
    );
  }

  async findItems(categoryId: string | null): Promise<MenuItemRow[]> {
    return this.dataSource.query<MenuItemRow[]>(
      `SELECT * FROM (
         SELECT
           r.id,
           r.name,
           r.description,
           r.image_url,
           r.selling_price AS price,
           COALESCE(
             MIN(FLOOR(COALESCE(p.stock, 0) / NULLIF(ri.quantity, 0)))
               FILTER (WHERE ri.id IS NOT NULL),
             0
           )::int AS stock,
           r.category_id,
           true AS is_recipe
         FROM recipes r
         LEFT JOIN recipe_ingredients ri
           ON ri.recipe_id = r.id
          AND ri.deleted_at IS NULL
         LEFT JOIN products p
           ON p.id = ri.product_id
          AND p.deleted_at IS NULL
         WHERE r.deleted_at IS NULL
           AND ($1::uuid IS NULL OR r.category_id = $1::uuid)
         GROUP BY r.id

         UNION ALL

         SELECT
           p.id,
           p.name,
           NULL::text,
           p.image_url,
           p.price,
           FLOOR(COALESCE(p.stock, 0))::int,
           p.category_id,
           false
         FROM products p
         WHERE p.deleted_at IS NULL
           AND p.is_visible_menu IS TRUE
           AND ($1::uuid IS NULL OR p.category_id = $1::uuid)
       ) item
       ORDER BY item.is_recipe DESC, item.name ASC`,
      [categoryId],
    );
  }

  async findPopular(limit: number): Promise<PopularItemRow[]> {
    return this.dataSource.query<PopularItemRow[]>(
      `SELECT ranked.item_id, ranked.is_recipe
       FROM (
         SELECT oi.product_id AS item_id, false AS is_recipe, SUM(oi.quantity) AS quantity
         FROM order_items oi
         WHERE oi.product_id IS NOT NULL
         GROUP BY oi.product_id

         UNION ALL

         SELECT oi.recipe_id AS item_id, true AS is_recipe, SUM(oi.quantity)
         FROM order_items oi
         WHERE oi.recipe_id IS NOT NULL
         GROUP BY oi.recipe_id
       ) ranked
       ORDER BY ranked.quantity DESC, ranked.item_id
       LIMIT LEAST(GREATEST(COALESCE($1, 6), 1), 12)`,
      [limit],
    );
  }

  async findAllowNoStock(): Promise<boolean> {
    const rows = await this.dataSource.query<Array<{ value: unknown }>>(
      `SELECT value FROM app_settings WHERE key = 'allow_no_stock' LIMIT 1`,
      [],
    );

    if (rows.length === 0) return false;

    const value = rows[0].value;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') return value === 'true';
    return false;
  }

  async findProductsByIds(ids: string[]): Promise<OrderSourceRow[]> {
    if (ids.length === 0) return [];

    return this.dataSource.query<OrderSourceRow[]>(
      `SELECT id, price, FLOOR(COALESCE(stock, 0))::int AS stock
       FROM products
       WHERE id = ANY($1::uuid[])
         AND deleted_at IS NULL
         AND is_visible_menu IS TRUE`,
      [ids],
    );
  }

  async findRecipesWithStockByIds(ids: string[]): Promise<OrderSourceRow[]> {
    if (ids.length === 0) return [];

    return this.dataSource.query<OrderSourceRow[]>(
      `SELECT
         r.id,
         r.selling_price AS price,
         COALESCE(
           MIN(FLOOR(COALESCE(p.stock, 0) / NULLIF(ri.quantity, 0)))
             FILTER (WHERE ri.id IS NOT NULL),
           0
         )::int AS stock
       FROM recipes r
       LEFT JOIN recipe_ingredients ri
         ON ri.recipe_id = r.id
        AND ri.deleted_at IS NULL
       LEFT JOIN products p
         ON p.id = ri.product_id
        AND p.deleted_at IS NULL
       WHERE r.id = ANY($1::uuid[])
         AND r.deleted_at IS NULL
       GROUP BY r.id`,
      [ids],
    );
  }

  async findClientByPhone(
    manager: EntityManager,
    phone: string,
  ): Promise<{ id: string } | null> {
    const rows = await manager.query<Array<{ id: string }>>(
      `SELECT * FROM clients
       WHERE phone = $1 AND deleted_at IS NULL
       ORDER BY updated_at DESC
       LIMIT 1`,
      [phone],
    );

    return rows[0] ?? null;
  }

  async createClient(
    manager: EntityManager,
    input: { name: string; phone: string; notes: string | null },
  ): Promise<Client> {
    return manager.save(Client, {
      id: randomUUID(),
      name: input.name,
      phone: input.phone,
      notes: input.notes,
      updatedAt: new Date(),
    });
  }

  async createOrder(
    manager: EntityManager,
    input: CreateOrderInput,
  ): Promise<Order> {
    let tableId: number | null = null;

    if (input.tableNumber !== null) {
      const tables = await manager.query<Array<{ id: number }>>(
        `UPDATE tables
         SET status = 'ocupada', updated_at = now()
         WHERE number_mesa = $1 AND deleted_at IS NULL
         RETURNING id`,
        [input.tableNumber],
      );

      if (tables.length === 0) {
        throw new TableNotFoundException(input.tableNumber);
      }

      tableId = tables[0].id;
    }

    const order = await manager.save(Order, {
      id: input.id,
      clientId: input.clientId,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      deliveryType: input.deliveryType,
      deliveryAddress: input.deliveryAddress,
      comments: input.comments,
      totalPrice: input.totalPrice,
      status: 'pending',
      tableId,
      origin: input.origin,
      kitchenStatus: 'unseen',
      cashierStatus: 'pending',
    });

    for (const line of input.lines) {
      await manager.insert(OrderItem, {
        id: randomUUID(),
        orderId: order.id,
        productId: line.productId,
        recipeId: line.recipeId,
        quantity: line.quantity,
        priceAtTime: line.price,
      });
    }

    return manager.findOneOrFail(Order, { where: { id: order.id } });
  }

  async findOrderById(id: string): Promise<Order | null> {
    return this.dataSource.getRepository(Order).findOne({ where: { id } });
  }

  async findOrderStatus(id: string): Promise<OrderStatusRow | null> {
    const rows = await this.dataSource.query<OrderStatusRow[]>(
      `SELECT order_number, status, cashier_status, delivery_type, total_price, created_at
       FROM orders
       WHERE id = $1
         AND origin IN ('caja', 'qr_cliente')
       LIMIT 1`,
      [id],
    );

    return rows[0] ?? null;
  }

  async updateTableStatus(
    number: number,
    status: 'por_cobrar' | 'esperando_cuenta',
  ): Promise<boolean> {
    const rows = await this.dataSource.query<Array<{ id: number }>>(
      `UPDATE tables
       SET status = $1, updated_at = now()
       WHERE number_mesa = $2 AND deleted_at IS NULL
       RETURNING id`,
      [status, number],
    );

    return rows.length > 0;
  }

  private readonly ordersWithItemsSql = `
    SELECT o.id, o.order_number, o.client_id, o.customer_name, o.customer_phone,
           o.delivery_type, o.delivery_address, o.comments, o.total_price,
           o.status, o.kitchen_status, o.cashier_status, o.created_at, o.table_id, o.origin,
           COALESCE(
             jsonb_agg(
               jsonb_build_object(
                 'id', oi.id,
                 'product_id', oi.product_id,
                 'recipe_id', oi.recipe_id,
                 'quantity', oi.quantity,
                 'price_at_time', oi.price_at_time,
                 'products', jsonb_build_object('name', p.name),
                 'recipes', jsonb_build_object('name', r.name)
               )
             ) FILTER (WHERE oi.id IS NOT NULL),
             '[]'::jsonb
           ) AS order_items
    FROM orders o
    LEFT JOIN order_items oi ON oi.order_id = o.id
    LEFT JOIN products p ON p.id = oi.product_id AND p.deleted_at IS NULL
    LEFT JOIN recipes r ON r.id = oi.recipe_id AND r.deleted_at IS NULL
  `;

  async findOrdersByStatus(status: string, limit: number): Promise<OrderListItemRow[]> {
    return this.dataSource.query<OrderListItemRow[]>(
      `${this.ordersWithItemsSql}
       WHERE o.status = $1 AND o.origin IN ('caja', 'qr_cliente')
       GROUP BY o.id
       ORDER BY o.created_at DESC
       LIMIT $2`,
      [status, limit],
    );
  }

  async findOrderByIdWithItems(id: string): Promise<OrderListItemRow | null> {
    const rows = await this.dataSource.query<OrderListItemRow[]>(
      `${this.ordersWithItemsSql}
       WHERE o.id = $1 AND o.origin IN ('caja', 'qr_cliente')
       GROUP BY o.id
       LIMIT 1`,
      [id],
    );

    return rows[0] ?? null;
  }

  async findOrderForUpdate(id: string, manager: EntityManager): Promise<OrderRow | null> {
    const rows = await manager.query<OrderRow[]>(
      `SELECT id, order_number, client_id, customer_name, customer_phone,
              delivery_type, delivery_address, comments, total_price,
              status, kitchen_status, cashier_status, created_at, table_id, origin
       FROM orders
       WHERE id = $1
       FOR UPDATE`,
      [id],
    );

    return rows[0] ?? null;
  }

  async updateOrderStatus(
    id: string,
    status: string,
    kitchenStatus: string | null,
    cashierStatus: string | null,
    manager: EntityManager,
  ): Promise<OrderRow> {
    const rows = await manager.query<OrderRow[]>(
      `UPDATE orders
       SET status = $2,
           kitchen_status = COALESCE($3, kitchen_status),
           cashier_status = COALESCE($4, cashier_status)
       WHERE id = $1
       RETURNING id, order_number, client_id, customer_name, customer_phone,
                 delivery_type, delivery_address, comments, total_price,
                 status, kitchen_status, cashier_status, created_at, table_id, origin`,
      [id, status, kitchenStatus, cashierStatus],
    );

    return rows[0];
  }

  async releaseTable(tableId: number, manager: EntityManager): Promise<void> {
    await manager.query(
      `UPDATE tables
       SET status = 'libre', updated_at = now()
       WHERE id = $1 AND status <> 'libre'`,
      [tableId],
    );
  }

  async findTables(): Promise<TableRow[]> {
    return this.dataSource.query<TableRow[]>(
      `SELECT id, number_mesa, status, created_at
       FROM tables
       WHERE deleted_at IS NULL
       ORDER BY number_mesa ASC`,
      [],
    );
  }

  async updateTableStatusById(id: number, status: string): Promise<TableRow | null> {
    const rows = await this.dataSource.query<TableRow[]>(
      `UPDATE tables
       SET status = $2, updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id, number_mesa, status, created_at`,
      [id, status],
    );

    return rows[0] ?? null;
  }
}
