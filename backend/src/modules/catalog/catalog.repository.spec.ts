import { BadRequestException, ConflictException } from '@nestjs/common';
import { CatalogRepository } from './catalog.repository.js';

const CATEGORY_ID = '11111111-1111-4111-8111-111111111111';
const PRODUCT_ID = '22222222-2222-4222-8222-222222222222';
const OTHER_PRODUCT_ID = '33333333-3333-4333-8333-333333333333';
const RECIPE_ID = '44444444-4444-4444-8444-444444444444';
const INGREDIENT_ID_A = '55555555-5555-4555-8555-555555555555';
const INGREDIENT_ID_B = '66666666-6666-4666-8666-666666666666';
const INGREDIENT_ID_C = '77777777-7777-4777-8777-777777777777';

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

function createRepository() {
  const manager = { query: vi.fn() };
  const dataSource = {
    query: vi.fn(),
    transaction: vi.fn(async (callback: (manager: any) => Promise<any>) =>
      callback(manager),
    ),
  };
  return {
    repository: new CatalogRepository(dataSource as any),
    dataSource,
    manager,
  };
}

describe('CatalogRepository.adjustStock', () => {
  it('suma el delta y devuelve el producto actualizado', async () => {
    const { repository, manager } = createRepository();
    manager.query
      .mockResolvedValueOnce([{ id: PRODUCT_ID, stock: 5 }])
      .mockResolvedValueOnce([productRow({ stock: 7 })]);

    const result = await repository.adjustStock(PRODUCT_ID, { delta: 2 });

    expect(result).toEqual(productRow({ stock: 7 }));
    expect(manager.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('UPDATE public.products'),
      [PRODUCT_ID, 7],
    );
  });

  it('rechaza un stock negativo sin actualizar', async () => {
    const { repository, manager } = createRepository();
    manager.query.mockResolvedValueOnce([{ id: PRODUCT_ID, stock: 1 }]);

    await expect(
      repository.adjustStock(PRODUCT_ID, { delta: -2 }),
    ).rejects.toThrow(BadRequestException);
    expect(manager.query).toHaveBeenCalledTimes(1);
  });

  it('devuelve null si el producto no existe', async () => {
    const { repository, manager } = createRepository();
    manager.query.mockResolvedValueOnce([]);

    await expect(
      repository.adjustStock(PRODUCT_ID, { delta: 1 }),
    ).resolves.toBeNull();
  });
});

describe('CatalogRepository.deleteProduct', () => {
  it('rechaza el borrado si el producto está en una receta activa', async () => {
    const { repository, manager } = createRepository();
    manager.query
      .mockResolvedValueOnce([{ id: PRODUCT_ID }])
      .mockResolvedValueOnce([{ used: true }]);

    await expect(repository.deleteProduct(PRODUCT_ID)).rejects.toThrow(
      ConflictException,
    );
    expect(manager.query).toHaveBeenCalledTimes(2);
  });

  it('elimina el producto si no está en recetas activas', async () => {
    const { repository, manager } = createRepository();
    manager.query
      .mockResolvedValueOnce([{ id: PRODUCT_ID }])
      .mockResolvedValueOnce([{ used: false }])
      .mockResolvedValueOnce([]);

    await expect(repository.deleteProduct(PRODUCT_ID)).resolves.toBe(true);
    expect(manager.query).toHaveBeenCalledTimes(3);
  });
});

describe('CatalogRepository.deleteCategory', () => {
  it('rechaza el borrado si la categoría tiene productos o recetas', async () => {
    const { repository, manager } = createRepository();
    manager.query
      .mockResolvedValueOnce([{ id: CATEGORY_ID }])
      .mockResolvedValueOnce([{ has_products: true, has_recipes: false }]);

    await expect(repository.deleteCategory(CATEGORY_ID)).rejects.toThrow(
      ConflictException,
    );
  });

  it('elimina la categoría si no tiene contenido', async () => {
    const { repository, manager } = createRepository();
    manager.query
      .mockResolvedValueOnce([{ id: CATEGORY_ID }])
      .mockResolvedValueOnce([{ has_products: false, has_recipes: false }])
      .mockResolvedValueOnce([]);

    await expect(repository.deleteCategory(CATEGORY_ID)).resolves.toBe(true);
  });
});

describe('CatalogRepository.updateRecipe', () => {
  it('sincroniza ingredientes: borra los removidos, actualiza cambios e inserta nuevos', async () => {
    const { repository, manager } = createRepository();

    const currentIngredients = [
      { id: INGREDIENT_ID_A, product_id: PRODUCT_ID, quantity: '1' },
      { id: INGREDIENT_ID_B, product_id: OTHER_PRODUCT_ID, quantity: '2' },
    ];
    const finalIngredients = [
      { id: INGREDIENT_ID_A, recipe_id: RECIPE_ID, product_id: PRODUCT_ID, quantity: 3 },
      { id: INGREDIENT_ID_C, recipe_id: RECIPE_ID, product_id: '88888888-8888-4888-8888-888888888888', quantity: 1 },
    ];

    manager.query.mockImplementation(async (sql: string) => {
      const normalized = sql.replace(/\s+/g, ' ');
      if (normalized.includes('FOR UPDATE') && normalized.includes('public.recipes')) {
        return [recipeRow()];
      }
      if (normalized.includes('INSERT INTO public.recipes')) {
        return [];
      }
      if (normalized.includes('SELECT id FROM public.products')) {
        return [
          { id: PRODUCT_ID },
          { id: '88888888-8888-4888-8888-888888888888' },
        ];
      }
      if (normalized.includes('SELECT id, product_id, quantity FROM public.recipe_ingredients')) {
        return currentIngredients;
      }
      if (normalized.includes('UPDATE public.recipe_ingredients') && normalized.includes('deleted_at')) {
        return [];
      }
      if (normalized.includes('UPDATE public.recipe_ingredients')) {
        return [];
      }
      if (normalized.includes('INSERT INTO public.recipe_ingredients')) {
        return [];
      }
      if (normalized.includes('SELECT id, name, description') && normalized.includes('FROM public.recipes')) {
        return [recipeRow({ selling_price: '25.00' })];
      }
      if (normalized.includes('SELECT id, recipe_id, product_id, quantity FROM public.recipe_ingredients')) {
        return finalIngredients;
      }
      return [];
    });

    const result = await repository.updateRecipe(
      RECIPE_ID,
      { selling_price: 25 },
      [
        { id: INGREDIENT_ID_A, product_id: PRODUCT_ID, quantity: 3 },
        {
          id: INGREDIENT_ID_C,
          product_id: '88888888-8888-4888-8888-888888888888',
          quantity: 1,
        },
      ],
    );

    expect(result).not.toBeNull();
    expect(result!.recipe.selling_price).toBe('25.00');
    expect(result!.ingredients).toEqual(finalIngredients);

    const updates = manager.query.mock.calls
      .map(([sql, params]) => ({ sql, params }))
      .filter(({ sql }) => sql.includes('UPDATE public.recipe_ingredients'));
    expect(updates).toHaveLength(2);
    expect(updates[0].params).toEqual([INGREDIENT_ID_B]);
    expect(updates[1].params).toEqual([INGREDIENT_ID_A, 3]);

    const inserts = manager.query.mock.calls
      .map(([sql, params]) => ({ sql, params }))
      .filter(({ sql }) => sql.includes('INSERT INTO public.recipe_ingredients'));
    expect(inserts).toHaveLength(1);
    expect(inserts[0].params).toEqual([
      INGREDIENT_ID_C,
      RECIPE_ID,
      '88888888-8888-4888-8888-888888888888',
      1,
    ]);
  });

  it('rechaza ingredientes que ya no existen', async () => {
    const { repository, manager } = createRepository();
    manager.query.mockImplementation(async (sql: string) => {
      const normalized = sql.replace(/\s+/g, ' ');
      if (normalized.includes('FOR UPDATE') && normalized.includes('public.recipes')) {
        return [recipeRow()];
      }
      if (normalized.includes('INSERT INTO public.recipes')) {
        return [];
      }
      if (normalized.includes('SELECT id FROM public.products')) {
        return [];
      }
      return [];
    });

    await expect(
      repository.updateRecipe(RECIPE_ID, {}, [
        { product_id: PRODUCT_ID, quantity: 1 },
      ]),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('CatalogRepository.createRecipe', () => {
  it('rechaza ingredientes que ya no existen', async () => {
    const { repository, manager } = createRepository();
    manager.query.mockImplementation(async (sql: string) => {
      const normalized = sql.replace(/\s+/g, ' ');
      if (normalized.includes('INSERT INTO public.recipes')) {
        return [recipeRow()];
      }
      if (normalized.includes('SELECT id FROM public.products')) {
        return [];
      }
      return [];
    });

    await expect(
      repository.createRecipe({
        name: 'Combo',
        selling_price: 22,
        ingredients: [{ product_id: PRODUCT_ID, quantity: 1 }],
      }),
    ).rejects.toThrow(BadRequestException);
  });
});