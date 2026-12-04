import { MobileService } from './mobile.service.js';

const CATEGORY_ID = '11111111-1111-4111-8111-111111111111';
const PRODUCT_ID = '22222222-2222-4222-8222-222222222222';
const RECIPE_ID = '33333333-3333-4333-8333-333333333333';
const INGREDIENT_PRODUCT_ID = '44444444-4444-4444-8444-444444444444';

function createRepository() {
  return {
    findCategories: vi.fn(),
    findProducts: vi.fn(),
    findRecipes: vi.fn(),
    findRecipeIngredients: vi.fn(),
  };
}

function createService(repository: any) {
  return new MobileService(repository);
}

describe('MobileService.getCategories', () => {
  it('maps categories and dates to the mobile contract', async () => {
    const repository = createRepository();
    repository.findCategories.mockResolvedValue([
      {
        id: CATEGORY_ID,
        name: 'Bebidas',
        updated_at: new Date('2026-12-02T18:00:00.000Z'),
        server_updated_at: new Date('2026-12-02T18:00:00.000Z'),
      },
    ]);

    const service = createService(repository);
    const result = await service.getCategories();

    expect(repository.findCategories).toHaveBeenCalledTimes(1);
    expect(result).toEqual([
      {
        id: CATEGORY_ID,
        name: 'Bebidas',
        updatedAt: '2026-12-02T18:00:00.000Z',
      },
    ]);
  });
});

describe('MobileService.getProducts', () => {
  it('maps products and passes the category filter', async () => {
    const repository = createRepository();
    repository.findProducts.mockResolvedValue([
      {
        id: PRODUCT_ID,
        image_url: null,
        name: 'Pollo',
        cost: '2.50',
        price: '10.00',
        stock: 4,
        category_id: CATEGORY_ID,
        is_visible_menu: true,
        is_supply: false,
        updated_at: new Date('2026-12-02T18:00:00.000Z'),
        server_updated_at: new Date('2026-12-02T18:00:00.000Z'),
      },
    ]);

    const service = createService(repository);
    const result = await service.getProducts(CATEGORY_ID);

    expect(repository.findProducts).toHaveBeenCalledWith(CATEGORY_ID);
    expect(result).toEqual([
      {
        id: PRODUCT_ID,
        image_url: undefined,
        name: 'Pollo',
        cost: 2.5,
        price: 10,
        stock: 4,
        category_id: CATEGORY_ID,
        is_visible_menu: 1,
        is_supply: 0,
        sincronizado: 1,
        updated_at: '2026-12-02T18:00:00.000Z',
        server_updated_at: '2026-12-02T18:00:00.000Z',
      },
    ]);
  });

  it('passes null when no category filter is provided', async () => {
    const repository = createRepository();
    repository.findProducts.mockResolvedValue([]);

    const service = createService(repository);
    await service.getProducts();

    expect(repository.findProducts).toHaveBeenCalledWith(null);
  });
});

describe('MobileService.getRecipes', () => {
  it('maps recipes with ingredients, stock and cost', async () => {
    const repository = createRepository();
    repository.findRecipes.mockResolvedValue([
      {
        id: RECIPE_ID,
        name: 'Combo',
        description: 'Combo de pollo',
        image_url: null,
        selling_price: '22.00',
        category_id: CATEGORY_ID,
        cost: '8.25',
        stock: 3,
        updated_at: new Date('2026-12-02T18:00:00.000Z'),
        server_updated_at: new Date('2026-12-02T18:00:00.000Z'),
      },
    ]);
    repository.findRecipeIngredients.mockResolvedValue([
      {
        id: '55555555-5555-4555-8555-555555555555',
        recipe_id: RECIPE_ID,
        product_id: INGREDIENT_PRODUCT_ID,
        product_name: 'Pollo',
        product_image: null,
        quantity: 2,
        product_stock: 10,
        product_cost: '2.50',
      },
    ]);

    const service = createService(repository);
    const result = await service.getRecipes();

    expect(repository.findRecipes).toHaveBeenCalledTimes(1);
    expect(repository.findRecipeIngredients).toHaveBeenCalledWith([RECIPE_ID]);
    expect(result).toEqual([
      expect.objectContaining({
        id: RECIPE_ID,
        name: 'Combo',
        selling_price: 22,
        cost: 8.25,
        stock: 3,
        maxUnits: 5,
        canPrepare: true,
        sincronizado: 1,
        updated_at: '2026-12-02T18:00:00.000Z',
        ingredients: [
          expect.objectContaining({
            product_id: INGREDIENT_PRODUCT_ID,
            product_name: 'Pollo',
            quantity: 2,
            product_stock: 10,
            product_cost: 2.5,
          }),
        ],
      }),
    ]);
  });

  it('marks recipes without ingredients as not prepareable', async () => {
    const repository = createRepository();
    repository.findRecipes.mockResolvedValue([
      {
        id: RECIPE_ID,
        name: 'Vacio',
        description: null,
        image_url: null,
        selling_price: '10.00',
        category_id: null,
        cost: '0.00',
        stock: 0,
        updated_at: null,
        server_updated_at: null,
      },
    ]);
    repository.findRecipeIngredients.mockResolvedValue([]);

    const service = createService(repository);
    const result = await service.getRecipes();

    expect(result[0]).toEqual(
      expect.objectContaining({
        maxUnits: undefined,
        canPrepare: false,
        ingredients: [],
      }),
    );
  });
});