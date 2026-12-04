import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { CatalogService } from './catalog.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { CreateRecipeDto } from './dto/create-recipe.dto.js';
import { StockUpdateDto } from './dto/stock-update.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { UpdateRecipeDto } from './dto/update-recipe.dto.js';

const CATEGORY_ID = '11111111-1111-4111-8111-111111111111';
const PRODUCT_ID = '22222222-2222-4222-8222-222222222222';
const RECIPE_ID = '33333333-3333-4333-8333-333333333333';
const INGREDIENT_PRODUCT_ID = '44444444-4444-4444-8444-444444444444';

function categoryRow(overrides: Record<string, any> = {}) {
  return {
    id: CATEGORY_ID,
    name: 'Bebidas',
    updated_at: new Date('2026-12-02T18:00:00.000Z'),
    server_updated_at: new Date('2026-12-02T18:00:00.000Z'),
    ...overrides,
  };
}

function productRow(overrides: Record<string, any> = {}) {
  return {
    id: PRODUCT_ID,
    image_url: null,
    name: 'Pollo',
    cost: '2.50',
    price: '10.00',
    stock: 5,
    category_id: CATEGORY_ID,
    is_visible_menu: true,
    is_supply: false,
    updated_at: new Date('2026-12-02T18:00:00.000Z'),
    server_updated_at: new Date('2026-12-02T18:00:00.000Z'),
    ...overrides,
  };
}

function recipeRow(overrides: Record<string, any> = {}) {
  return {
    id: RECIPE_ID,
    name: 'Combo',
    description: null,
    image_url: null,
    selling_price: '22.00',
    category_id: CATEGORY_ID,
    updated_at: new Date('2026-12-02T18:00:00.000Z'),
    server_updated_at: new Date('2026-12-02T18:00:00.000Z'),
    ...overrides,
  };
}

function ingredientResponse(overrides: Record<string, any> = {}) {
  return {
    id: '55555555-5555-4555-8555-555555555555',
    recipe_id: RECIPE_ID,
    product_id: INGREDIENT_PRODUCT_ID,
    quantity: 2,
    ...overrides,
  };
}

function createRepository() {
  return {
    findCategoryByName: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    deleteCategory: vi.fn(),
    findCategoryById: vi.fn(),
    createProduct: vi.fn(),
    updateProduct: vi.fn(),
    deleteProduct: vi.fn(),
    findProductById: vi.fn(),
    findRecipeById: vi.fn(),
    adjustStock: vi.fn(),
    createRecipe: vi.fn(),
    updateRecipe: vi.fn(),
    deleteRecipe: vi.fn(),
  };
}

function createService(repository: any) {
  return new CatalogService(repository);
}

describe('CatalogService.categorías', () => {
  it('crea y mapea la categoría', async () => {
    const repository = createRepository();
    repository.findCategoryByName.mockResolvedValue(null);
    repository.createCategory.mockImplementation(async (input: any) =>
      categoryRow(input),
    );

    const service = createService(repository);
    const result = await service.createCategory({ name: '  Bebidas  ' } as CreateCategoryDto);

    expect(repository.createCategory).toHaveBeenCalledWith({
      id: expect.any(String),
      name: 'Bebidas',
    });
    expect(result).toEqual({
      id: expect.any(String),
      name: 'Bebidas',
      updated_at: '2026-12-02T18:00:00.000Z',
      server_updated_at: '2026-12-02T18:00:00.000Z',
    });
  });

  it('rechaza nombres duplicados', async () => {
    const repository = createRepository();
    repository.findCategoryByName.mockResolvedValue(categoryRow());

    const service = createService(repository);

    await expect(
      service.createCategory({ name: 'Bebidas' } as CreateCategoryDto),
    ).rejects.toThrow(ConflictException);
  });

  it('actualiza la categoría y rechaza duplicados', async () => {
    const repository = createRepository();
    repository.findCategoryByName.mockResolvedValue(null);
    repository.updateCategory.mockResolvedValue(categoryRow({ name: 'Jugos' }));

    const service = createService(repository);
    const result = await service.updateCategory(CATEGORY_ID, {
      name: 'Jugos',
    } as UpdateCategoryDto);

    expect(repository.findCategoryByName).toHaveBeenCalledWith('Jugos', CATEGORY_ID);
    expect(result.name).toBe('Jugos');
  });

  it('falla si la categoría no existe', async () => {
    const repository = createRepository();
    repository.updateCategory.mockResolvedValue(null);

    const service = createService(repository);

    await expect(
      service.updateCategory(CATEGORY_ID, { name: 'Nueva' } as UpdateCategoryDto),
    ).rejects.toThrow(NotFoundException);
  });

  it('elimina la categoría', async () => {
    const repository = createRepository();
    repository.deleteCategory.mockResolvedValue(true);

    const service = createService(repository);
    await expect(service.deleteCategory(CATEGORY_ID)).resolves.toEqual({
      success: true,
    });
  });

  it('falla si la categoría no existe al eliminar', async () => {
    const repository = createRepository();
    repository.deleteCategory.mockResolvedValue(false);

    const service = createService(repository);

    await expect(service.deleteCategory(CATEGORY_ID)).rejects.toThrow(
      NotFoundException,
    );
  });
});

describe('CatalogService.productos', () => {
  it('crea un producto y mapea números', async () => {
    const repository = createRepository();
    repository.findCategoryById.mockResolvedValue(categoryRow());
    repository.createProduct.mockImplementation(async (input: any) =>
      productRow(input),
    );

    const service = createService(repository);
    const result = await service.createProduct({
      id: PRODUCT_ID,
      name: 'Pollo',
      price: 10,
      cost: 2.5,
      stock: 5,
      category_id: CATEGORY_ID,
      is_visible_menu: true,
      is_supply: false,
    } as CreateProductDto);

    expect(result).toEqual({
      id: PRODUCT_ID,
      image_url: null,
      name: 'Pollo',
      cost: 2.5,
      price: 10,
      stock: 5,
      category_id: CATEGORY_ID,
      is_visible_menu: true,
      is_supply: false,
      updated_at: '2026-12-02T18:00:00.000Z',
      server_updated_at: '2026-12-02T18:00:00.000Z',
    });
  });

  it('es idempotente si el producto ya existe con el ID enviado', async () => {
    const repository = createRepository();
    repository.findProductById.mockResolvedValue(productRow());

    const service = createService(repository);
    const result = await service.createProduct({
      id: PRODUCT_ID,
      name: 'Pollo',
      price: 10,
      category_id: CATEGORY_ID,
    } as CreateProductDto);

    expect(result.id).toBe(PRODUCT_ID);
    expect(repository.createProduct).not.toHaveBeenCalled();
  });

  it('rechaza precio 0 en un producto no supply', async () => {
    const repository = createRepository();
    const service = createService(repository);

    await expect(
      service.createProduct({
        name: 'Producto',
        price: 0,
        category_id: CATEGORY_ID,
      } as CreateProductDto),
    ).rejects.toThrow(BadRequestException);
    expect(repository.createProduct).not.toHaveBeenCalled();
  });

  it('permite precio 0 en un producto supply', async () => {
    const repository = createRepository();
    repository.findCategoryById.mockResolvedValue(categoryRow());
    repository.createProduct.mockImplementation(async (input: any) =>
      productRow(input),
    );

    const service = createService(repository);
    await service.createProduct({
      name: 'Materia prima',
      price: 0,
      category_id: CATEGORY_ID,
      is_supply: true,
    } as CreateProductDto);

    expect(repository.createProduct).toHaveBeenCalledTimes(1);
  });

  it('falla si la categoría no existe', async () => {
    const repository = createRepository();
    repository.findCategoryById.mockResolvedValue(null);

    const service = createService(repository);

    await expect(
      service.createProduct({
        name: 'Pollo',
        price: 10,
        category_id: CATEGORY_ID,
      } as CreateProductDto),
    ).rejects.toThrow(BadRequestException);
  });

  it('actualiza un producto y valida el precio', async () => {
    const repository = createRepository();
    repository.findProductById.mockResolvedValue(productRow());
    repository.updateProduct.mockResolvedValue(productRow({ price: '12.00' }));

    const service = createService(repository);
    const result = await service.updateProduct(PRODUCT_ID, {
      price: 12,
    } as UpdateProductDto);

    expect(result.price).toBe(12);
  });

  it('rechaza convertir un producto supply a no supply sin precio', async () => {
    const repository = createRepository();
    repository.findProductById.mockResolvedValue(
      productRow({ price: '0.00', is_supply: true }),
    );

    const service = createService(repository);

    await expect(
      service.updateProduct(PRODUCT_ID, {
        is_supply: false,
      } as UpdateProductDto),
    ).rejects.toThrow(BadRequestException);
  });

  it('falla si el producto no existe', async () => {
    const repository = createRepository();
    repository.findProductById.mockResolvedValue(null);
    repository.updateProduct.mockResolvedValue(null);

    const service = createService(repository);

    await expect(
      service.updateProduct(PRODUCT_ID, { name: 'Nuevo' } as UpdateProductDto),
    ).rejects.toThrow(NotFoundException);
  });

  it('elimina un producto', async () => {
    const repository = createRepository();
    repository.deleteProduct.mockResolvedValue(true);

    const service = createService(repository);
    await expect(service.deleteProduct(PRODUCT_ID)).resolves.toEqual({
      success: true,
    });
  });

  it('falla si el producto no existe al eliminar', async () => {
    const repository = createRepository();
    repository.deleteProduct.mockResolvedValue(false);

    const service = createService(repository);

    await expect(service.deleteProduct(PRODUCT_ID)).rejects.toThrow(
      NotFoundException,
    );
  });
});

describe('CatalogService.stock', () => {
  it('ajusta stock con delta', async () => {
    const repository = createRepository();
    repository.adjustStock.mockResolvedValue(productRow({ stock: 7 }));

    const service = createService(repository);
    const result = await service.adjustStock(PRODUCT_ID, {
      delta: 2,
    } as StockUpdateDto);

    expect(repository.adjustStock).toHaveBeenCalledWith(PRODUCT_ID, {
      stock: undefined,
      delta: 2,
    });
    expect(result.stock).toBe(7);
  });

  it('ajusta stock con valor absoluto', async () => {
    const repository = createRepository();
    repository.adjustStock.mockResolvedValue(productRow({ stock: 3 }));

    const service = createService(repository);
    const result = await service.adjustStock(PRODUCT_ID, {
      stock: 3,
    } as StockUpdateDto);

    expect(result.stock).toBe(3);
  });

  it('rechaza enviar stock y delta a la vez', async () => {
    const repository = createRepository();
    const service = createService(repository);

    await expect(
      service.adjustStock(PRODUCT_ID, { stock: 3, delta: 1 } as StockUpdateDto),
    ).rejects.toThrow(BadRequestException);
    expect(repository.adjustStock).not.toHaveBeenCalled();
  });

  it('rechaza no enviar stock ni delta', async () => {
    const repository = createRepository();
    const service = createService(repository);

    await expect(
      service.adjustStock(PRODUCT_ID, {} as StockUpdateDto),
    ).rejects.toThrow(BadRequestException);
  });

  it('falla si el producto no existe', async () => {
    const repository = createRepository();
    repository.adjustStock.mockResolvedValue(null);

    const service = createService(repository);

    await expect(
      service.adjustStock(PRODUCT_ID, { delta: 1 } as StockUpdateDto),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('CatalogService.recetas', () => {
  it('crea la receta con ingredientes', async () => {
    const repository = createRepository();
    repository.findCategoryById.mockResolvedValue(categoryRow());
    repository.createRecipe.mockResolvedValue({
      recipe: recipeRow(),
      ingredients: [ingredientResponse()],
    });

    const service = createService(repository);
    const result = await service.createRecipe({
      name: 'Combo',
      selling_price: 22,
      category_id: CATEGORY_ID,
      ingredients: [
        { product_id: INGREDIENT_PRODUCT_ID, quantity: 2 },
      ],
    } as CreateRecipeDto);

    expect(result.selling_price).toBe(22);
    expect(result.ingredients).toHaveLength(1);
    expect(repository.createRecipe).toHaveBeenCalledTimes(1);
  });

  it('es idempotente si la receta ya existe con el ID enviado', async () => {
    const repository = createRepository();
    repository.findRecipeById.mockResolvedValue({
      recipe: recipeRow(),
      ingredients: [ingredientResponse()],
    });

    const service = createService(repository);
    const result = await service.createRecipe({
      id: RECIPE_ID,
      name: 'Combo',
      selling_price: 22,
      ingredients: [{ product_id: INGREDIENT_PRODUCT_ID, quantity: 2 }],
    } as CreateRecipeDto);

    expect(result.id).toBe(RECIPE_ID);
    expect(repository.createRecipe).not.toHaveBeenCalled();
  });

  it('rechaza recetas sin ingredientes', async () => {
    const repository = createRepository();
    const service = createService(repository);

    await expect(
      service.createRecipe({
        name: 'Vacio',
        selling_price: 10,
        ingredients: [],
      } as CreateRecipeDto),
    ).rejects.toThrow(BadRequestException);
    expect(repository.createRecipe).not.toHaveBeenCalled();
  });

  it('rechaza ingredientes repetidos', async () => {
    const repository = createRepository();
    const service = createService(repository);

    await expect(
      service.createRecipe({
        name: 'Combo',
        selling_price: 22,
        ingredients: [
          { product_id: INGREDIENT_PRODUCT_ID, quantity: 1 },
          { product_id: INGREDIENT_PRODUCT_ID, quantity: 2 },
        ],
      } as CreateRecipeDto),
    ).rejects.toThrow(BadRequestException);
  });

  it('falla si la categoría no existe', async () => {
    const repository = createRepository();
    repository.findCategoryById.mockResolvedValue(null);

    const service = createService(repository);

    await expect(
      service.createRecipe({
        name: 'Combo',
        selling_price: 22,
        category_id: CATEGORY_ID,
        ingredients: [{ product_id: INGREDIENT_PRODUCT_ID, quantity: 1 }],
      } as CreateRecipeDto),
    ).rejects.toThrow(BadRequestException);
  });

  it('actualiza la receta y sus ingredientes', async () => {
    const repository = createRepository();
    repository.findCategoryById.mockResolvedValue(categoryRow());
    repository.updateRecipe.mockResolvedValue({
      recipe: recipeRow({ selling_price: '25.00' }),
      ingredients: [ingredientResponse({ quantity: 3 })],
    });

    const service = createService(repository);
    const result = await service.updateRecipe(RECIPE_ID, {
      selling_price: 25,
      ingredients: [
        { id: '55555555-5555-4555-8555-555555555555', product_id: INGREDIENT_PRODUCT_ID, quantity: 3 },
      ],
    } as UpdateRecipeDto);

    expect(result.selling_price).toBe(25);
    expect(result.ingredients[0].quantity).toBe(3);
  });

  it('falla si la receta no existe', async () => {
    const repository = createRepository();
    repository.updateRecipe.mockResolvedValue(null);

    const service = createService(repository);

    await expect(
      service.updateRecipe(RECIPE_ID, { name: 'Nuevo' } as UpdateRecipeDto),
    ).rejects.toThrow(NotFoundException);
  });

  it('elimina la receta', async () => {
    const repository = createRepository();
    repository.deleteRecipe.mockResolvedValue(true);

    const service = createService(repository);
    await expect(service.deleteRecipe(RECIPE_ID)).resolves.toEqual({
      success: true,
    });
  });

  it('falla si la receta no existe al eliminar', async () => {
    const repository = createRepository();
    repository.deleteRecipe.mockResolvedValue(false);

    const service = createService(repository);

    await expect(service.deleteRecipe(RECIPE_ID)).rejects.toThrow(
      NotFoundException,
    );
  });
});