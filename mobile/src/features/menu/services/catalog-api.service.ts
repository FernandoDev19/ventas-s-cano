import { apiFetch } from "@/src/core/api/client";
import type { CategoryType } from "../../categories/types/category.type";
import type { ProductType } from "../../inventory/types/product.type";
import type { RecipeIngredientType, RecipeType } from "../../recipes/types/recipe.type";

type ApiCategory = {
  id: string;
  name: string;
  updatedAt: string | null;
};

type ApiProduct = {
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

type ApiRecipeIngredient = {
  id: string;
  recipe_id: string;
  product_id: string;
  product_name: string;
  product_image?: string;
  quantity: number;
  product_stock: number;
  product_cost?: number;
};

type ApiRecipe = {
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
  ingredients: ApiRecipeIngredient[];
  sincronizado: 0 | 1;
  updated_at: string | null;
  server_updated_at: string | null;
};

const CATALOG_TIMEOUT_MS = 8000;

async function get<T>(path: string): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CATALOG_TIMEOUT_MS);

  try {
    return await apiFetch<T>(path, { signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

export const CatalogApiService = {
  async getCategories(): Promise<CategoryType[]> {
    const categories = await get<ApiCategory[]>("/mobile/catalog/categories");

    return categories.map((category) => ({
      id: category.id,
      name: category.name,
      sincronizado: 1,
      updated_at: category.updatedAt ?? undefined,
    }));
  },

  async getProducts(categoryId?: string): Promise<ProductType[]> {
    const query = categoryId
      ? `?category_id=${encodeURIComponent(categoryId)}`
      : "";
    const products = await get<ApiProduct[]>(
      `/mobile/catalog/products${query}`,
    );

    return products.map((product) => ({
      id: product.id,
      image_url: product.image_url,
      name: product.name,
      cost: product.cost,
      price: product.price,
      stock: product.stock,
      category_id: product.category_id,
      is_visible_menu: product.is_visible_menu,
      is_supply: product.is_supply,
      sincronizado: 1,
      updated_at: product.updated_at ?? undefined,
    }));
  },

  async getRecipes(): Promise<RecipeType[]> {
    const recipes = await get<ApiRecipe[]>("/mobile/catalog/recipes");

    return recipes.map((recipe) => ({
      id: recipe.id,
      name: recipe.name,
      description: recipe.description,
      image_url: recipe.image_url,
      selling_price: recipe.selling_price,
      category_id: recipe.category_id,
      cost: recipe.cost,
      stock: recipe.stock,
      maxUnits: recipe.maxUnits,
      canPrepare: recipe.canPrepare,
      ingredients: recipe.ingredients.map(
        (ingredient): RecipeIngredientType => ({
          id: ingredient.id,
          recipe_id: ingredient.recipe_id,
          product_id: ingredient.product_id,
          product_name: ingredient.product_name,
          product_image: ingredient.product_image,
          quantity: ingredient.quantity,
          product_cost: ingredient.product_cost,
          product_stock: ingredient.product_stock,
          sincronizado: 1,
          updated_at: recipe.updated_at ?? undefined,
        }),
      ),
      sincronizado: 1,
      updated_at: recipe.updated_at ?? undefined,
    }));
  },
};