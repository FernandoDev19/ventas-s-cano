import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { CatalogRepository, type RecipeIngredientResponse } from './catalog.repository.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { CreateRecipeDto } from './dto/create-recipe.dto.js';
import { RecipeIngredientDto } from './dto/recipe-ingredient.dto.js';
import { StockUpdateDto } from './dto/stock-update.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { UpdateRecipeDto } from './dto/update-recipe.dto.js';

export type CategoryResponse = {
  id: string;
  name: string;
  updated_at: string;
  server_updated_at: string;
};

export type ProductResponse = {
  id: string;
  image_url: string | null;
  name: string;
  cost: number;
  price: number;
  stock: number;
  category_id: string;
  is_visible_menu: boolean;
  is_supply: boolean;
  updated_at: string;
  server_updated_at: string;
};

export type RecipeResponse = {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  selling_price: number;
  category_id: string | null;
  ingredients: RecipeIngredientResponse[];
  updated_at: string;
  server_updated_at: string;
};

@Injectable()
export class CatalogService {
  constructor(private readonly repository: CatalogRepository) {}

  async createCategory(dto: CreateCategoryDto): Promise<CategoryResponse> {
    const existing = await this.repository.findCategoryByName(dto.name);
    if (existing) {
      throw new ConflictException('Ya existe una categoría con ese nombre.');
    }

    const row = await this.repository.createCategory({
      id: randomUUID(),
      name: dto.name.trim(),
    });
    return this.toCategoryResponse(row);
  }

  async updateCategory(
    id: string,
    dto: UpdateCategoryDto,
  ): Promise<CategoryResponse> {
    if (dto.name === undefined) {
      throw new BadRequestException('Debes enviar al menos un campo.');
    }

    const existing = await this.repository.findCategoryByName(dto.name.trim(), id);
    if (existing) {
      throw new ConflictException('Ya existe una categoría con ese nombre.');
    }

    const row = await this.repository.updateCategory(id, { name: dto.name.trim() });
    if (!row) throw new NotFoundException('Categoría no encontrada.');
    return this.toCategoryResponse(row);
  }

  async deleteCategory(id: string): Promise<{ success: true }> {
    const deleted = await this.repository.deleteCategory(id);
    if (!deleted) throw new NotFoundException('Categoría no encontrada.');
    return { success: true };
  }

  async createProduct(dto: CreateProductDto): Promise<ProductResponse> {
    if (dto.id) {
      const existing = await this.repository.findProductById(dto.id);
      if (existing) return this.toProductResponse(existing);
    }

    await this.assertCategoryExists(dto.category_id);
    this.assertProductPrice(dto.price, dto.is_supply ?? false);

    const row = await this.repository.createProduct({
      id: dto.id ?? randomUUID(),
      name: dto.name.trim(),
      price: dto.price,
      cost: dto.cost ?? 0,
      stock: dto.stock ?? 0,
      category_id: dto.category_id,
      image_url: normalizeImageUrl(dto.image_url),
      is_visible_menu: dto.is_visible_menu ?? true,
      is_supply: dto.is_supply ?? false,
    });
    return this.toProductResponse(row);
  }

  async updateProduct(id: string, dto: UpdateProductDto): Promise<ProductResponse> {
    if (!this.hasProductChanges(dto)) {
      throw new BadRequestException('Debes enviar al menos un campo.');
    }

    await this.assertProductPriceForUpdate(id, dto);

    if (dto.category_id !== undefined) {
      await this.assertCategoryExists(dto.category_id);
    }

    const row = await this.repository.updateProduct(id, {
      name: dto.name?.trim(),
      price: dto.price,
      cost: dto.cost,
      stock: dto.stock,
      category_id: dto.category_id,
      image_url:
        dto.image_url === undefined
          ? undefined
          : normalizeImageUrl(dto.image_url),
      is_visible_menu: dto.is_visible_menu,
      is_supply: dto.is_supply,
    });
    if (!row) throw new NotFoundException('Producto no encontrado.');
    return this.toProductResponse(row);
  }

  async deleteProduct(id: string): Promise<{ success: true }> {
    const deleted = await this.repository.deleteProduct(id);
    if (!deleted) throw new NotFoundException('Producto no encontrado.');
    return { success: true };
  }

  async adjustStock(id: string, dto: StockUpdateDto): Promise<ProductResponse> {
    if (dto.stock === undefined && dto.delta === undefined) {
      throw new BadRequestException('Envía stock o delta.');
    }
    if (dto.stock !== undefined && dto.delta !== undefined) {
      throw new BadRequestException('Envía solo stock o delta, no ambos.');
    }

    const row = await this.repository.adjustStock(id, {
      stock: dto.stock,
      delta: dto.delta,
    });
    if (!row) throw new NotFoundException('Producto no encontrado.');
    return this.toProductResponse(row);
  }

  async createRecipe(dto: CreateRecipeDto): Promise<RecipeResponse> {
    if (dto.id) {
      const existing = await this.repository.findRecipeById(dto.id);
      if (existing) return this.toRecipeResponse(existing.recipe, existing.ingredients);
    }

    if (dto.ingredients.length === 0) {
      throw new BadRequestException('La receta debe tener al menos un ingrediente.');
    }
    this.assertUniqueIngredients(dto.ingredients);
    if (dto.category_id !== undefined && dto.category_id !== null) {
      await this.assertCategoryExists(dto.category_id);
    }

    const result = await this.repository.createRecipe({
      id: dto.id ?? randomUUID(),
      name: dto.name.trim(),
      description: dto.description ?? null,
      image_url: normalizeImageUrl(dto.image_url),
      selling_price: dto.selling_price,
      category_id: dto.category_id ?? null,
      ingredients: dto.ingredients.map((ing) => ({
        id: ing.id,
        product_id: ing.product_id,
        quantity: ing.quantity,
      })),
    });

    return this.toRecipeResponse(result.recipe, result.ingredients);
  }

  async updateRecipe(id: string, dto: UpdateRecipeDto): Promise<RecipeResponse> {
    if (!this.hasRecipeChanges(dto)) {
      throw new BadRequestException('Debes enviar al menos un campo.');
    }
    if (dto.ingredients !== undefined) {
      this.assertUniqueIngredients(dto.ingredients);
    }
    if (dto.category_id !== undefined && dto.category_id !== null) {
      await this.assertCategoryExists(dto.category_id);
    }

    const result = await this.repository.updateRecipe(
      id,
      {
        name: dto.name?.trim(),
        description: dto.description,
        image_url:
          dto.image_url === undefined
            ? undefined
            : normalizeImageUrl(dto.image_url),
        selling_price: dto.selling_price,
        category_id: dto.category_id,
      },
      dto.ingredients?.map((ing) => ({
        id: ing.id,
        product_id: ing.product_id,
        quantity: ing.quantity,
      })),
    );

    if (!result) throw new NotFoundException('Receta no encontrada.');
    return this.toRecipeResponse(result.recipe, result.ingredients);
  }

  async deleteRecipe(id: string): Promise<{ success: true }> {
    const deleted = await this.repository.deleteRecipe(id);
    if (!deleted) throw new NotFoundException('Receta no encontrada.');
    return { success: true };
  }

  private async assertCategoryExists(categoryId: string): Promise<void> {
    const category = await this.repository.findCategoryById(categoryId);
    if (!category) {
      throw new BadRequestException(
        'La categoría no existe o está eliminada.',
      );
    }
  }

  private assertProductPrice(price: number, isSupply: boolean): void {
    if (!isSupply && price <= 0) {
      throw new BadRequestException(
        'El precio de un producto no debe ser 0.',
      );
    }
  }

  private async assertProductPriceForUpdate(
    id: string,
    dto: UpdateProductDto,
  ): Promise<void> {
    if (dto.price === undefined && dto.is_supply === undefined) return;

    const current = await this.repository.findProductById(id);
    if (!current) throw new NotFoundException('Producto no encontrado.');

    const isSupply = dto.is_supply ?? current.is_supply;
    const price = dto.price !== undefined ? dto.price : Number(current.price);
    this.assertProductPrice(price, isSupply);
  }

  private assertUniqueIngredients(
    ingredients: RecipeIngredientDto[],
  ): void {
    const seen = new Set<string>();
    for (const ingredient of ingredients) {
      if (seen.has(ingredient.product_id)) {
        throw new BadRequestException(
          'La receta contiene ingredientes repetidos.',
        );
      }
      seen.add(ingredient.product_id);
    }
  }

  private hasProductChanges(dto: UpdateProductDto): boolean {
    return (
      dto.name !== undefined ||
      dto.price !== undefined ||
      dto.cost !== undefined ||
      dto.stock !== undefined ||
      dto.category_id !== undefined ||
      dto.image_url !== undefined ||
      dto.is_visible_menu !== undefined ||
      dto.is_supply !== undefined
    );
  }

  private hasRecipeChanges(dto: UpdateRecipeDto): boolean {
    return (
      dto.name !== undefined ||
      dto.description !== undefined ||
      dto.image_url !== undefined ||
      dto.selling_price !== undefined ||
      dto.category_id !== undefined ||
      dto.ingredients !== undefined
    );
  }

  private toCategoryResponse(row: {
    id: string;
    name: string;
    updated_at: Date;
    server_updated_at: Date;
  }): CategoryResponse {
    return {
      id: row.id,
      name: row.name,
      updated_at: new Date(row.updated_at).toISOString(),
      server_updated_at: new Date(row.server_updated_at).toISOString(),
    };
  }

  private toProductResponse(row: {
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
  }): ProductResponse {
    return {
      id: row.id,
      image_url: row.image_url,
      name: row.name,
      cost: Number(row.cost),
      price: Number(row.price),
      stock: row.stock,
      category_id: row.category_id,
      is_visible_menu: row.is_visible_menu,
      is_supply: row.is_supply,
      updated_at: new Date(row.updated_at).toISOString(),
      server_updated_at: new Date(row.server_updated_at).toISOString(),
    };
  }

  private toRecipeResponse(
    recipe: {
      id: string;
      name: string;
      description: string | null;
      image_url: string | null;
      selling_price: string;
      category_id: string | null;
      updated_at: Date;
      server_updated_at: Date;
    },
    ingredients: RecipeIngredientResponse[],
  ): RecipeResponse {
    return {
      id: recipe.id,
      name: recipe.name,
      description: recipe.description,
      image_url: recipe.image_url,
      selling_price: Number(recipe.selling_price),
      category_id: recipe.category_id,
      ingredients,
      updated_at: new Date(recipe.updated_at).toISOString(),
      server_updated_at: new Date(recipe.server_updated_at).toISOString(),
    };
  }
}

function normalizeImageUrl(
  value: string | null | undefined,
): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}