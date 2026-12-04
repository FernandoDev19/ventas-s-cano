import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import type { DataSource, EntityManager } from 'typeorm';

export type CategoryRow = {
  id: string;
  name: string;
  updated_at: Date;
  server_updated_at: Date;
};

export type ProductRow = {
  id: string;
  image_url: string | null;
  name: string;
  cost: string;
  price: string;
  stock: number;
  category_id: string;
  is_visible_menu: boolean;
  is_supply: boolean;
  updated_at: Date;
  server_updated_at: Date;
};

export type RecipeRow = {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  selling_price: string;
  category_id: string | null;
  updated_at: Date;
  server_updated_at: Date;
};

export type RecipeIngredientResponse = {
  id: string;
  recipe_id: string;
  product_id: string;
  quantity: number;
};

export type RecipeIngredientInput = {
  id?: string;
  product_id: string;
  quantity: number;
};

export type CreateProductData = {
  id?: string;
  name: string;
  price: number;
  cost?: number;
  stock?: number;
  category_id: string;
  image_url?: string | null;
  is_visible_menu?: boolean;
  is_supply?: boolean;
};

export type UpdateProductData = {
  name?: string;
  price?: number;
  cost?: number;
  stock?: number;
  category_id?: string;
  image_url?: string | null;
  is_visible_menu?: boolean;
  is_supply?: boolean;
};

export type CreateRecipeData = {
  id?: string;
  name: string;
  description?: string | null;
  image_url?: string | null;
  selling_price: number;
  category_id?: string | null;
  ingredients: RecipeIngredientInput[];
};

export type UpdateRecipeData = {
  name?: string;
  description?: string | null;
  image_url?: string | null;
  selling_price?: number;
  category_id?: string | null;
};

export type RecipeWriteResult = {
  recipe: RecipeRow;
  ingredients: RecipeIngredientResponse[];
};

@Injectable()
export class CatalogRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async createCategory(input: { id: string; name: string }): Promise<CategoryRow> {
    const rows = await this.dataSource.query<CategoryRow[]>(
      `INSERT INTO public.categories (id, name, updated_at)
       VALUES ($1, $2, now())
       RETURNING id, name, updated_at, server_updated_at`,
      [input.id, input.name],
    );
    return rows[0];
  }

  async updateCategory(
    id: string,
    input: { name: string },
  ): Promise<CategoryRow | null> {
    const rows = await this.dataSource.query<CategoryRow[]>(
      `UPDATE public.categories
       SET name = $2, updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id, name, updated_at, server_updated_at`,
      [id, input.name],
    );
    return rows[0] ?? null;
  }

  async deleteCategory(id: string): Promise<boolean> {
    return this.dataSource.transaction(async (manager) => {
      const rows = await manager.query<Array<{ id: string }>>(
        `SELECT id
         FROM public.categories
         WHERE id = $1 AND deleted_at IS NULL
         FOR UPDATE`,
        [id],
      );
      if (rows.length === 0) return false;

      const content = await manager.query<
        Array<{ has_products: boolean; has_recipes: boolean }>
      >(
        `SELECT
           EXISTS (
             SELECT 1 FROM public.products
             WHERE category_id = $1 AND deleted_at IS NULL
           ) AS has_products,
           EXISTS (
             SELECT 1 FROM public.recipes
             WHERE category_id = $1 AND deleted_at IS NULL
           ) AS has_recipes`,
        [id],
      );

      if (content[0].has_products || content[0].has_recipes) {
        throw new ConflictException(
          'La categoría tiene productos o recetas asignados.',
        );
      }

      await manager.query(
        `UPDATE public.categories
         SET deleted_at = now(), updated_at = now()
         WHERE id = $1`,
        [id],
      );
      return true;
    });
  }

  async findCategoryById(id: string): Promise<CategoryRow | null> {
    const rows = await this.dataSource.query<CategoryRow[]>(
      `SELECT id, name, updated_at, server_updated_at
       FROM public.categories
       WHERE id = $1 AND deleted_at IS NULL`,
      [id],
    );
    return rows[0] ?? null;
  }

  async findCategoryByName(
    name: string,
    excludeId?: string,
  ): Promise<{ id: string } | null> {
    const rows = await this.dataSource.query<Array<{ id: string }>>(
      `SELECT id
       FROM public.categories
       WHERE LOWER(name) = LOWER($1)
         AND deleted_at IS NULL
         AND ($2::uuid IS NULL OR id <> $2::uuid)
       LIMIT 1`,
      [name, excludeId ?? null],
    );
    return rows[0] ?? null;
  }

  async createProduct(input: CreateProductData): Promise<ProductRow> {
    const id = input.id ?? randomUUID();
    const rows = await this.dataSource.query<ProductRow[]>(
      `INSERT INTO public.products
        (id, image_url, name, price, cost, stock, category_id,
         is_visible_menu, is_supply, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now())
       RETURNING id, image_url, name, cost, price, stock, category_id,
                 is_visible_menu, is_supply, updated_at, server_updated_at`,
      [
        id,
        input.image_url ?? null,
        input.name,
        input.price,
        input.cost ?? 0,
        input.stock ?? 0,
        input.category_id,
        input.is_visible_menu ?? true,
        input.is_supply ?? false,
      ],
    );
    return rows[0];
  }

  async updateProduct(
    id: string,
    input: UpdateProductData,
  ): Promise<ProductRow | null> {
    const fields: string[] = [];
    const values: unknown[] = [];

    const add = (column: string, value: unknown) => {
      values.push(value);
      fields.push(`${column} = $${values.length}`);
    };

    if (input.name !== undefined) add('name', input.name);
    if (input.price !== undefined) add('price', input.price);
    if (input.cost !== undefined) add('cost', input.cost);
    if (input.stock !== undefined) add('stock', input.stock);
    if (input.category_id !== undefined) add('category_id', input.category_id);
    if (input.image_url !== undefined) add('image_url', input.image_url);
    if (input.is_visible_menu !== undefined) {
      add('is_visible_menu', input.is_visible_menu);
    }
    if (input.is_supply !== undefined) add('is_supply', input.is_supply);

    if (fields.length === 0) return null;

    values.push(id);
    const rows = await this.dataSource.query<ProductRow[]>(
      `UPDATE public.products
       SET ${fields.join(', ')}, updated_at = now()
       WHERE id = $${values.length} AND deleted_at IS NULL
       RETURNING id, image_url, name, cost, price, stock, category_id,
                 is_visible_menu, is_supply, updated_at, server_updated_at`,
      values,
    );
    return rows[0] ?? null;
  }

  async deleteProduct(id: string): Promise<boolean> {
    return this.dataSource.transaction(async (manager) => {
      const rows = await manager.query<Array<{ id: string }>>(
        `SELECT id
         FROM public.products
         WHERE id = $1 AND deleted_at IS NULL
         FOR UPDATE`,
        [id],
      );
      if (rows.length === 0) return false;

      const used = await manager.query<Array<{ used: boolean }>>(
        `SELECT EXISTS (
           SELECT 1
           FROM public.recipe_ingredients ri
           JOIN public.recipes r ON r.id = ri.recipe_id
           WHERE ri.product_id = $1
             AND ri.deleted_at IS NULL
             AND r.deleted_at IS NULL
         ) AS used`,
        [id],
      );

      if (used[0].used) {
        throw new ConflictException(
          'El producto está usado en recetas activas. Quítalo de las recetas antes de eliminarlo.',
        );
      }

      await manager.query(
        `UPDATE public.products
         SET deleted_at = now(), updated_at = now()
         WHERE id = $1`,
        [id],
      );
      return true;
    });
  }

  async findProductById(id: string): Promise<ProductRow | null> {
    const rows = await this.dataSource.query<ProductRow[]>(
      `SELECT id, image_url, name, cost, price, stock, category_id,
              is_visible_menu, is_supply, updated_at, server_updated_at
       FROM public.products
       WHERE id = $1 AND deleted_at IS NULL`,
      [id],
    );
    return rows[0] ?? null;
  }

  async findRecipeById(id: string): Promise<RecipeWriteResult | null> {
    const recipeRows = await this.dataSource.query<RecipeRow[]>(
      `SELECT id, name, description, image_url, selling_price, category_id,
              updated_at, server_updated_at
       FROM public.recipes
       WHERE id = $1 AND deleted_at IS NULL`,
      [id],
    );
    if (recipeRows.length === 0) return null;

    const ingredientRows = await this.dataSource.query<
      Array<{ id: string; recipe_id: string; product_id: string; quantity: string }>
    >(
      `SELECT id, recipe_id, product_id, quantity
       FROM public.recipe_ingredients
       WHERE recipe_id = $1 AND deleted_at IS NULL
       ORDER BY id ASC`,
      [id],
    );

    return {
      recipe: recipeRows[0],
      ingredients: ingredientRows.map((row) => ({
        id: row.id,
        recipe_id: row.recipe_id,
        product_id: row.product_id,
        quantity: Number(row.quantity),
      })),
    };
  }

  async adjustStock(
    id: string,
    input: { stock?: number; delta?: number },
  ): Promise<ProductRow | null> {
    return this.dataSource.transaction(async (manager) => {
      const rows = await manager.query<Array<{ id: string; stock: number }>>(
        `SELECT id, stock
         FROM public.products
         WHERE id = $1 AND deleted_at IS NULL
         FOR UPDATE`,
        [id],
      );
      if (rows.length === 0) return null;

      const current = Number(rows[0].stock);
      const next =
        input.stock !== undefined
          ? input.stock
          : current + Number(input.delta);

      if (next < 0) {
        throw new BadRequestException('El stock no puede ser negativo.');
      }

      const updated = await manager.query<ProductRow[]>(
        `UPDATE public.products
         SET stock = $2, updated_at = now()
         WHERE id = $1
         RETURNING id, image_url, name, cost, price, stock, category_id,
                   is_visible_menu, is_supply, updated_at, server_updated_at`,
        [id, next],
      );
      return updated[0] ?? null;
    });
  }

  async createRecipe(input: CreateRecipeData): Promise<RecipeWriteResult> {
    return this.dataSource.transaction(async (manager) => {
      const id = input.id ?? randomUUID();
      const recipeRows = await manager.query<RecipeRow[]>(
        `INSERT INTO public.recipes
          (id, name, description, image_url, selling_price, category_id, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, now())
         RETURNING id, name, description, image_url, selling_price,
                   category_id, updated_at, server_updated_at`,
        [
          id,
          input.name,
          input.description ?? null,
          input.image_url ?? null,
          input.selling_price,
          input.category_id ?? null,
        ],
      );

      await this.insertIngredients(manager, id, input.ingredients);
      const ingredients = await this.loadIngredients(manager, id);
      return { recipe: recipeRows[0], ingredients };
    });
  }

  async updateRecipe(
    id: string,
    input: UpdateRecipeData,
    ingredients?: RecipeIngredientInput[],
  ): Promise<RecipeWriteResult | null> {
    return this.dataSource.transaction(async (manager) => {
      const recipeRows = await manager.query<RecipeRow[]>(
        `SELECT id, name, description, image_url, selling_price, category_id,
                updated_at, server_updated_at
         FROM public.recipes
         WHERE id = $1 AND deleted_at IS NULL
         FOR UPDATE`,
        [id],
      );
      if (recipeRows.length === 0) return null;

      const sets: string[] = [];
      const values: unknown[] = [];

      const add = (column: string, value: unknown) => {
        values.push(value);
        sets.push(`${column} = $${values.length}`);
      };

      if (input.name !== undefined) add('name', input.name);
      if (input.description !== undefined) add('description', input.description);
      if (input.image_url !== undefined) add('image_url', input.image_url);
      if (input.selling_price !== undefined) {
        add('selling_price', input.selling_price);
      }
      if (input.category_id !== undefined) {
        add('category_id', input.category_id);
      }

      if (sets.length > 0) {
        values.push(id);
        await manager.query(
          `UPDATE public.recipes
           SET ${sets.join(', ')}, updated_at = now()
           WHERE id = $${values.length}`,
          values,
        );
      }

      if (ingredients !== undefined) {
        await this.syncIngredients(manager, id, ingredients);
      }

      const updated = await manager.query<RecipeRow[]>(
        `SELECT id, name, description, image_url, selling_price, category_id,
                updated_at, server_updated_at
         FROM public.recipes
         WHERE id = $1`,
        [id],
      );

      return {
        recipe: updated[0],
        ingredients: await this.loadIngredients(manager, id),
      };
    });
  }

  async deleteRecipe(id: string): Promise<boolean> {
    return this.dataSource.transaction(async (manager) => {
      const rows = await manager.query<Array<{ id: string }>>(
        `SELECT id
         FROM public.recipes
         WHERE id = $1 AND deleted_at IS NULL
         FOR UPDATE`,
        [id],
      );
      if (rows.length === 0) return false;

      await manager.query(
        `UPDATE public.recipe_ingredients
         SET deleted_at = now(), updated_at = now()
         WHERE recipe_id = $1 AND deleted_at IS NULL`,
        [id],
      );

      await manager.query(
        `UPDATE public.recipes
         SET deleted_at = now(), updated_at = now()
         WHERE id = $1`,
        [id],
      );
      return true;
    });
  }

  private async insertIngredients(
    manager: EntityManager,
    recipeId: string,
    ingredients: RecipeIngredientInput[],
  ): Promise<void> {
    const productIds = [...new Set(ingredients.map((i) => i.product_id))];
    const existing = await manager.query<Array<{ id: string }>>(
      `SELECT id
       FROM public.products
       WHERE id = ANY($1::uuid[]) AND deleted_at IS NULL`,
      [productIds],
    );

    if (existing.length !== productIds.length) {
      throw new BadRequestException('Uno o más ingredientes ya no existen.');
    }

    for (const ing of ingredients) {
      await manager.query(
        `INSERT INTO public.recipe_ingredients
          (id, recipe_id, product_id, quantity, updated_at)
         VALUES ($1, $2, $3, $4, now())`,
        [ing.id ?? randomUUID(), recipeId, ing.product_id, ing.quantity],
      );
    }
  }

  private async syncIngredients(
    manager: EntityManager,
    recipeId: string,
    ingredients: RecipeIngredientInput[],
  ): Promise<void> {
    const productIds = [...new Set(ingredients.map((i) => i.product_id))];
    const existing = await manager.query<Array<{ id: string }>>(
      `SELECT id
       FROM public.products
       WHERE id = ANY($1::uuid[]) AND deleted_at IS NULL`,
      [productIds],
    );

    if (existing.length !== productIds.length) {
      throw new BadRequestException('Uno o más ingredientes ya no existen.');
    }

    const current = await manager.query<
      Array<{ id: string; product_id: string; quantity: string }>
    >(
      `SELECT id, product_id, quantity
       FROM public.recipe_ingredients
       WHERE recipe_id = $1 AND deleted_at IS NULL`,
      [recipeId],
    );

    const currentByProduct = new Map(
      current.map((row) => [row.product_id, row]),
    );
    const wanted = new Map(ingredients.map((ing) => [ing.product_id, ing]));

    for (const row of current) {
      if (!wanted.has(row.product_id)) {
        await manager.query(
          `UPDATE public.recipe_ingredients
           SET deleted_at = now(), updated_at = now()
           WHERE id = $1`,
          [row.id],
        );
      }
    }

    for (const ing of ingredients) {
      const row = currentByProduct.get(ing.product_id);
      if (row) {
        if (Number(row.quantity) !== ing.quantity) {
          await manager.query(
            `UPDATE public.recipe_ingredients
             SET quantity = $2, updated_at = now()
             WHERE id = $1`,
            [row.id, ing.quantity],
          );
        }
      } else {
        await manager.query(
          `INSERT INTO public.recipe_ingredients
            (id, recipe_id, product_id, quantity, updated_at)
           VALUES ($1, $2, $3, $4, now())`,
          [ing.id ?? randomUUID(), recipeId, ing.product_id, ing.quantity],
        );
      }
    }
  }

  private async loadIngredients(
    manager: EntityManager,
    recipeId: string,
  ): Promise<RecipeIngredientResponse[]> {
    const rows = await manager.query<
      Array<{ id: string; recipe_id: string; product_id: string; quantity: string }>
    >(
      `SELECT id, recipe_id, product_id, quantity
       FROM public.recipe_ingredients
       WHERE recipe_id = $1 AND deleted_at IS NULL
       ORDER BY id ASC`,
      [recipeId],
    );

    return rows.map((row) => ({
      id: row.id,
      recipe_id: row.recipe_id,
      product_id: row.product_id,
      quantity: Number(row.quantity),
    }));
  }
}