import { CategoriesService } from "../../categories/services/categories.service";
import type { CategoryType } from "../../categories/types/category.type";
import { ProductsService } from "../../inventory/services/products.service";
import type { ProductType } from "../../inventory/types/product.type";
import { RecipesService } from "../../recipes/services/recipes.service";
import type { RecipeType } from "../../recipes/types/recipe.type";
import { CatalogApiService } from "./catalog-api.service";

export type CatalogSource = "server" | "local";

export type CatalogResult<T> = {
  data: T;
  source: CatalogSource;
};

async function withLocalFallback<T>(
  loadServer: () => Promise<T>,
  loadLocal: () => Promise<T>,
): Promise<CatalogResult<T>> {
  try {
    return { data: await loadServer(), source: "server" };
  } catch (error) {
    console.warn(
      "Catálogo: el backend no respondió, usando los datos locales.",
      error,
    );
    return { data: await loadLocal(), source: "local" };
  }
}

export const CatalogService = {
  async getCategories(): Promise<CatalogResult<CategoryType[]>> {
    return withLocalFallback(
      () => CatalogApiService.getCategories(),
      () => CategoriesService.getAll(),
    );
  },

  async getProducts(
    categoryId?: string,
  ): Promise<CatalogResult<ProductType[]>> {
    return withLocalFallback(
      () => CatalogApiService.getProducts(categoryId),
      () =>
        ProductsService.getAllMenu(
          categoryId ? { category_id: categoryId } : undefined,
        ),
    );
  },

  async getRecipes(): Promise<CatalogResult<RecipeType[]>> {
    return withLocalFallback(
      () => CatalogApiService.getRecipes(),
      () => RecipesService.getAll(),
    );
  },
};