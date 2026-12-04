import { ConflictException, Injectable } from '@nestjs/common';
import { MobileRepository } from './mobile.repository.js';
import type { ReconcileSaleDto } from './dto/reconcile-sale.dto.js';

export type CategoryResponse = {
  id: string;
  name: string;
  updatedAt: string | null;
};

export type ProductResponse = {
  id: string;
  image_url?: string;
  name: string;
  cost?: number;
  price: number;
  stock: number;
  category_id: string;
  is_visible_menu: 0 | 1;
  is_supply: 0 | 1;
  sincronizado: 0 | 1;
  updated_at: string | null;
  server_updated_at: string | null;
};

export type RecipeIngredientResponse = {
  id: string;
  recipe_id: string;
  product_id: string;
  product_name: string;
  product_image?: string;
  quantity: number;
  product_stock: number;
  product_cost?: number;
};

export type RecipeResponse = {
  id: string;
  name: string;
  description?: string;
  image_url?: string;
  selling_price: number;
  category_id?: string | null;
  stock: number;
  cost: number;
  maxUnits?: number;
  canPrepare?: boolean;
  ingredients: RecipeIngredientResponse[];
  sincronizado: 0 | 1;
  updated_at: string | null;
  server_updated_at: string | null;
};

export type ReconciliationWarning = {
  type: 'unavailable' | 'price_changed' | 'out_of_stock';
  itemId: string;
  name: string;
  quantity: number;
  submittedPrice?: number;
  serverPrice?: number;
  priceDifference?: number;
  serverStock?: number;
  message: string;
};

export type ReconcileSaleResponse = {
  saleId: string;
  accepted: boolean;
  replayed: boolean;
  submittedTotal: number;
  serverTotal: number;
  totalDifference: number;
  warnings: ReconciliationWarning[];
  reconciledAt: string;
};

@Injectable()
export class MobileService {
  constructor(private readonly repository: MobileRepository) {}

  async getCategories(): Promise<CategoryResponse[]> {
    const categories = await this.repository.findCategories();
    return categories.map((category) => ({
      id: category.id,
      name: category.name,
      updatedAt: category.updated_at
        ? new Date(category.updated_at).toISOString()
        : null,
    }));
  }

  async getProducts(categoryId?: string): Promise<ProductResponse[]> {
    const products = await this.repository.findProducts(categoryId ?? null);
    return products.map((product) => ({
      id: product.id,
      image_url: product.image_url ?? undefined,
      name: product.name,
      cost: product.cost == null ? undefined : Number(product.cost),
      price: Number(product.price),
      stock: product.stock,
      category_id: product.category_id,
      is_visible_menu: product.is_visible_menu ? 1 : 0,
      is_supply: product.is_supply ? 1 : 0,
      sincronizado: 1,
      updated_at: product.updated_at
        ? new Date(product.updated_at).toISOString()
        : null,
      server_updated_at: product.server_updated_at
        ? new Date(product.server_updated_at).toISOString()
        : null,
    }));
  }

  async getRecipes(): Promise<RecipeResponse[]> {
    const recipes = await this.repository.findRecipes();
    const ingredientRows =
      recipes.length > 0
        ? await this.repository.findRecipeIngredients(
            recipes.map((recipe) => recipe.id),
          )
        : [];

    const ingredientsByRecipe = new Map<string, typeof ingredientRows>();
    for (const ingredient of ingredientRows) {
      const list = ingredientsByRecipe.get(ingredient.recipe_id) ?? [];
      list.push(ingredient);
      ingredientsByRecipe.set(ingredient.recipe_id, list);
    }

    return recipes.map((recipe) => {
      const ingredients: RecipeIngredientResponse[] = (
        ingredientsByRecipe.get(recipe.id) ?? []
      ).map((ingredient) => ({
        id: ingredient.id,
        recipe_id: ingredient.recipe_id,
        product_id: ingredient.product_id,
        product_name: ingredient.product_name,
        product_image: ingredient.product_image ?? undefined,
        quantity: Number(ingredient.quantity),
        product_stock: Number(ingredient.product_stock),
        product_cost:
          ingredient.product_cost == null
            ? undefined
            : Number(ingredient.product_cost),
      }));

      const maxUnits =
        ingredients.length === 0
          ? undefined
          : Math.min(
              ...ingredients.map(
                (ingredient) =>
                  Math.floor(ingredient.product_stock / ingredient.quantity),
              ),
            );

      const canPrepare =
        ingredients.length > 0 &&
        ingredients.every(
          (ingredient) => ingredient.product_stock >= ingredient.quantity,
        );

      return {
        id: recipe.id,
        name: recipe.name,
        description: recipe.description ?? undefined,
        image_url: recipe.image_url ?? undefined,
        selling_price: Number(recipe.selling_price),
        category_id: recipe.category_id ?? undefined,
        stock: recipe.stock,
        cost: Number(recipe.cost),
        maxUnits,
        canPrepare,
        ingredients,
        sincronizado: 1,
        updated_at: recipe.updated_at
          ? new Date(recipe.updated_at).toISOString()
          : null,
        server_updated_at: recipe.server_updated_at
          ? new Date(recipe.server_updated_at).toISOString()
          : null,
      };
    });
  }

  async reconcileSale(
    userId: string,
    dto: ReconcileSaleDto,
  ): Promise<ReconcileSaleResponse> {
    const existing = await this.repository.findReconciliationBySaleId(dto.saleId);
    if (existing) return this.toReconciliationResponse(existing, true);

    const productIds = [
      ...new Set(
        dto.items
          .filter((item) => item.type === 'product')
          .map((item) => item.id),
      ),
    ];
    const recipeIds = [
      ...new Set(
        dto.items
          .filter((item) => item.type === 'recipe')
          .map((item) => item.id),
      ),
    ];

    const [products, recipes, recipeStock] = await Promise.all([
      productIds.length > 0
        ? this.repository.findProductsByIds(productIds)
        : Promise.resolve([]),
      recipeIds.length > 0
        ? this.repository.findRecipesByIds(recipeIds)
        : Promise.resolve([]),
      recipeIds.length > 0
        ? this.repository.findRecipeStockByIds(recipeIds)
        : Promise.resolve([]),
    ]);

    const productMap = new Map(products.map((product) => [product.id, product]));
    const recipeMap = new Map(recipes.map((recipe) => [recipe.id, recipe]));
    const stockMap = new Map(
      recipeStock.map((stock) => [stock.id, stock.stock]),
    );

    const warnings: ReconciliationWarning[] = [];
    const serverSnapshot: unknown[] = [];
    let serverTotal = 0;

    for (const item of dto.items) {
      if (item.type === 'product') {
        const product = productMap.get(item.id);

        if (!product || product.deleted_at) {
          warnings.push({
            type: 'unavailable',
            itemId: item.id,
            name: product?.name ?? 'Producto',
            quantity: item.quantity,
            submittedPrice: item.price,
            message: 'Uno de los productos ya no está disponible.',
          });
          serverSnapshot.push({
            itemId: item.id,
            type: 'product',
            available: false,
          });
          continue;
        }

        const currentPrice = Number(product.price);
        const priceDifference = item.price - currentPrice;

        if (Math.abs(priceDifference) > 0.001) {
          warnings.push({
            type: 'price_changed',
            itemId: item.id,
            name: product.name,
            quantity: item.quantity,
            submittedPrice: item.price,
            serverPrice: currentPrice,
            priceDifference,
            message: `El precio de ${product.name} cambió.`,
          });
        }

        if (product.stock < item.quantity) {
          warnings.push({
            type: 'out_of_stock',
            itemId: item.id,
            name: product.name,
            quantity: item.quantity,
            serverPrice: currentPrice,
            serverStock: product.stock,
            message: `Solo hay ${product.stock} de ${product.name}.`,
          });
        }

        serverTotal += currentPrice * item.quantity;
        serverSnapshot.push({
          itemId: item.id,
          type: 'product',
          available: true,
          serverPrice: currentPrice,
          serverStock: product.stock,
        });
        continue;
      }

      const recipe = recipeMap.get(item.id);

      if (!recipe || recipe.deleted_at) {
        warnings.push({
          type: 'unavailable',
          itemId: item.id,
          name: recipe?.name ?? 'Receta',
          quantity: item.quantity,
          submittedPrice: item.price,
          message: 'Uno de los platos ya no está disponible.',
        });
        serverSnapshot.push({
          itemId: item.id,
          type: 'recipe',
          available: false,
        });
        continue;
      }

      const currentPrice = Number(recipe.selling_price);
      const priceDifference = item.price - currentPrice;

      if (Math.abs(priceDifference) > 0.001) {
        warnings.push({
          type: 'price_changed',
          itemId: item.id,
          name: recipe.name,
          quantity: item.quantity,
          submittedPrice: item.price,
          serverPrice: currentPrice,
          priceDifference,
          message: `El precio de ${recipe.name} cambió.`,
        });
      }

      const stock = stockMap.get(item.id) ?? 0;
      if (stock < item.quantity) {
        warnings.push({
          type: 'out_of_stock',
          itemId: item.id,
          name: recipe.name,
          quantity: item.quantity,
          serverPrice: currentPrice,
          serverStock: stock,
          message: `Solo hay ${stock} de ${recipe.name}.`,
        });
      }

      serverTotal += currentPrice * item.quantity;
      serverSnapshot.push({
        itemId: item.id,
        type: 'recipe',
        available: true,
        serverPrice: currentPrice,
        serverStock: stock,
      });
    }

    const saved = await this.repository.insertReconciliation({
      saleId: dto.saleId,
      userId,
      total: dto.total.toFixed(2),
      serverTotal: serverTotal.toFixed(2),
      payload: {
        saleId: dto.saleId,
        total: dto.total,
        clientId: dto.clientId,
        paymentMethod: dto.paymentMethod,
        items: dto.items.map((item) => ({
          type: item.type,
          id: item.id,
          quantity: item.quantity,
          price: item.price,
        })),
      },
      serverSnapshot,
      warnings,
    });

    if (!saved) {
      const existingReconciliation =
        await this.repository.findReconciliationBySaleId(dto.saleId);
      if (existingReconciliation) {
        return this.toReconciliationResponse(existingReconciliation, true);
      }
      throw new ConflictException('No se pudo guardar la reconciliación.');
    }

    return this.toReconciliationResponse(saved, false);
  }

  private toReconciliationResponse(
    row: {
      sale_id: string;
      total: string;
      server_total: string;
      warnings: unknown;
      created_at: Date;
    },
    replayed: boolean,
  ): ReconcileSaleResponse {
    const submittedTotal = Number(row.total);
    const serverTotal = Number(row.server_total);
    const rawWarnings = row.warnings;
    const warnings = (
      Array.isArray(rawWarnings)
        ? rawWarnings
        : typeof rawWarnings === 'string'
          ? JSON.parse(rawWarnings)
          : []
    ) as ReconciliationWarning[];

    return {
      saleId: row.sale_id,
      accepted: true,
      replayed,
      submittedTotal,
      serverTotal,
      totalDifference: serverTotal - submittedTotal,
      warnings,
      reconciledAt: new Date(row.created_at).toISOString(),
    };
  }
}