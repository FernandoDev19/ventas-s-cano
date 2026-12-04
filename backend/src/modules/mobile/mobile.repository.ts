import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';

export type CatalogCategory = {
  id: string;
  name: string;
  updated_at: Date | null;
  server_updated_at: Date | null;
};

export type CatalogProduct = {
  id: string;
  image_url: string | null;
  name: string;
  cost: string | null;
  price: string;
  stock: number;
  category_id: string;
  is_visible_menu: boolean;
  is_supply: boolean;
  updated_at: Date | null;
  server_updated_at: Date | null;
};

export type CatalogRecipe = {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  selling_price: string;
  category_id: string | null;
  cost: string;
  stock: number;
  updated_at: Date | null;
  server_updated_at: Date | null;
};

export type RecipeIngredientRow = {
  id: string;
  recipe_id: string;
  product_id: string;
  product_name: string;
  product_image: string | null;
  quantity: number;
  product_stock: number;
  product_cost: string | null;
};

export type ReconciliationRow = {
  id: string;
  sale_id: string;
  user_id: string;
  total: string;
  server_total: string;
  payload: unknown;
  server_snapshot: unknown;
  warnings: unknown;
  created_at: Date;
};

export type CurrentProduct = {
  id: string;
  name: string;
  price: string;
  stock: number;
  deleted_at: Date | null;
  is_visible_menu: boolean;
  is_supply: boolean;
};

export type CurrentRecipe = {
  id: string;
  name: string;
  selling_price: string;
  deleted_at: Date | null;
};

export type RecipeStock = {
  id: string;
  stock: number;
};

@Injectable()
export class MobileRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async findCategories(): Promise<CatalogCategory[]> {
    return this.dataSource.query<CatalogCategory[]>(
      `SELECT c.id, c.name, c.updated_at, c.server_updated_at
       FROM public.categories c
       WHERE c.deleted_at IS NULL
       ORDER BY c.name ASC`,
      [],
    );
  }

  async findProducts(categoryId: string | null): Promise<CatalogProduct[]> {
    return this.dataSource.query<CatalogProduct[]>(
      `SELECT p.id, p.image_url, p.name, p.cost, p.price, p.stock, p.category_id,
              p.is_visible_menu, p.is_supply, p.updated_at, p.server_updated_at
       FROM public.products p
       WHERE p.deleted_at IS NULL
         AND p.is_visible_menu = TRUE
         AND p.is_supply = FALSE
         AND ($1::uuid IS NULL OR p.category_id = $1::uuid)
       ORDER BY p.name ASC`,
      [categoryId],
    );
  }

  async findRecipes(): Promise<CatalogRecipe[]> {
    return this.dataSource.query<CatalogRecipe[]>(
      `SELECT r.id, r.name, r.description, r.image_url, r.selling_price,
              r.category_id, r.updated_at, r.server_updated_at,
              COALESCE(SUM(ri.quantity * p.cost), 0)::text AS cost,
              COALESCE(
                MIN(FLOOR(COALESCE(p.stock, 0) / NULLIF(ri.quantity, 0)))
                  FILTER (WHERE ri.id IS NOT NULL),
                0
              )::int AS stock
       FROM public.recipes r
       LEFT JOIN public.recipe_ingredients ri
         ON ri.recipe_id = r.id
        AND ri.deleted_at IS NULL
       LEFT JOIN public.products p
         ON p.id = ri.product_id
        AND p.deleted_at IS NULL
       WHERE r.deleted_at IS NULL
       GROUP BY r.id
       ORDER BY r.name ASC`,
      [],
    );
  }

  async findRecipeIngredients(recipeIds: string[]): Promise<RecipeIngredientRow[]> {
    if (recipeIds.length === 0) return [];

    return this.dataSource.query<RecipeIngredientRow[]>(
      `SELECT ri.id, ri.recipe_id, ri.product_id, p.name AS product_name,
              p.image_url AS product_image, ri.quantity,
              p.stock AS product_stock, p.cost AS product_cost
       FROM public.recipe_ingredients ri
       JOIN public.products p ON p.id = ri.product_id
       WHERE ri.recipe_id = ANY($1::uuid[])
         AND ri.deleted_at IS NULL
         AND p.deleted_at IS NULL
       ORDER BY ri.id ASC`,
      [recipeIds],
    );
  }

  async findProductsByIds(ids: string[]): Promise<CurrentProduct[]> {
    if (ids.length === 0) return [];

    return this.dataSource.query<CurrentProduct[]>(
      `SELECT id, name, price, stock, deleted_at, is_visible_menu, is_supply
       FROM public.products
       WHERE id = ANY($1::uuid[])`,
      [ids],
    );
  }

  async findRecipesByIds(ids: string[]): Promise<CurrentRecipe[]> {
    if (ids.length === 0) return [];

    return this.dataSource.query<CurrentRecipe[]>(
      `SELECT id, name, selling_price, deleted_at
       FROM public.recipes
       WHERE id = ANY($1::uuid[])`,
      [ids],
    );
  }

  async findRecipeStockByIds(ids: string[]): Promise<RecipeStock[]> {
    if (ids.length === 0) return [];

    return this.dataSource.query<RecipeStock[]>(
      `SELECT r.id,
              COALESCE(
                MIN(FLOOR(COALESCE(p.stock, 0) / NULLIF(ri.quantity, 0)))
                  FILTER (WHERE ri.id IS NOT NULL),
                0
              )::int AS stock
       FROM public.recipes r
       LEFT JOIN public.recipe_ingredients ri
         ON ri.recipe_id = r.id
        AND ri.deleted_at IS NULL
       LEFT JOIN public.products p
         ON p.id = ri.product_id
        AND p.deleted_at IS NULL
       WHERE r.id = ANY($1::uuid[])
       GROUP BY r.id`,
      [ids],
    );
  }

  async findReconciliationBySaleId(saleId: string): Promise<ReconciliationRow | null> {
    const rows = await this.dataSource.query<ReconciliationRow[]>(
      `SELECT id, sale_id, user_id, total, server_total, payload,
              server_snapshot, warnings, created_at
       FROM public.sale_reconciliations
       WHERE sale_id = $1
       LIMIT 1`,
      [saleId],
    );

    return rows[0] ?? null;
  }

  async insertReconciliation(input: {
    saleId: string;
    userId: string;
    total: string;
    serverTotal: string;
    payload: unknown;
    serverSnapshot: unknown;
    warnings: unknown[];
  }): Promise<ReconciliationRow | null> {
    const rows = await this.dataSource.query<ReconciliationRow[]>(
      `INSERT INTO public.sale_reconciliations
         (sale_id, user_id, total, server_total, payload, server_snapshot, warnings)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb)
       ON CONFLICT (sale_id) DO NOTHING
       RETURNING *`,
      [
        input.saleId,
        input.userId,
        input.total,
        input.serverTotal,
        JSON.stringify(input.payload),
        JSON.stringify(input.serverSnapshot),
        JSON.stringify(input.warnings),
      ],
    );

    return rows[0] ?? null;
  }
}