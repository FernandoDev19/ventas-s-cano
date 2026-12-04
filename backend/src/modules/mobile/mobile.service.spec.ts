import { MobileService } from './mobile.service.js';

const SALE_ID = '33333333-3333-4333-8333-333333333333';
const PRODUCT_ID = '11111111-1111-4111-8111-111111111111';
const RECIPE_ID = '22222222-2222-4222-8222-222222222222';

function createRepository() {
  return {
    findReconciliationBySaleId: vi.fn(),
    findProductsByIds: vi.fn(),
    findRecipesByIds: vi.fn(),
    findRecipeStockByIds: vi.fn(),
    insertReconciliation: vi.fn(),
  };
}

function createService(repository: any) {
  return new MobileService(repository);
}

function dto(overrides: Record<string, any> = {}) {
  return {
    saleId: SALE_ID,
    total: 20,
    items: [
      { type: 'product', id: PRODUCT_ID, quantity: 2, price: 10 },
    ],
    ...overrides,
  } as any;
}

function savedRow(overrides: Record<string, any> = {}) {
  return {
    sale_id: SALE_ID,
    total: '20.00',
    server_total: '24.00',
    warnings: [],
    created_at: new Date('2026-12-02T00:00:00.000Z'),
    ...overrides,
  };
}

describe('MobileService.reconcileSale', () => {
  it('warns about price changes and missing stock without blocking', async () => {
    const repository = createRepository();
    repository.findReconciliationBySaleId.mockResolvedValue(null);
    repository.findProductsByIds.mockResolvedValue([
      {
        id: PRODUCT_ID,
        name: 'Pollo',
        price: '12.00',
        stock: 1,
        deleted_at: null,
        is_visible_menu: true,
        is_supply: false,
      },
    ]);
    repository.findRecipesByIds.mockResolvedValue([]);
    repository.findRecipeStockByIds.mockResolvedValue([]);
    repository.insertReconciliation.mockImplementation(async (input) =>
      savedRow({
        total: input.total,
        server_total: input.serverTotal,
        warnings: input.warnings,
      }),
    );

    const service = createService(repository);
    const result = await service.reconcileSale('user-1', dto());

    expect(result.accepted).toBe(true);
    expect(result.replayed).toBe(false);
    expect(result.submittedTotal).toBe(20);
    expect(result.serverTotal).toBe(24);
    expect(result.totalDifference).toBe(4);
    expect(result.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'price_changed',
          itemId: PRODUCT_ID,
          serverPrice: 12,
        }),
        expect.objectContaining({
          type: 'out_of_stock',
          itemId: PRODUCT_ID,
          serverStock: 1,
        }),
      ]),
    );
    expect(repository.insertReconciliation).toHaveBeenCalledTimes(1);
  });

  it('returns the existing reconciliation when the sale id is replayed', async () => {
    const repository = createRepository();
    repository.findReconciliationBySaleId.mockResolvedValue(
      savedRow({ warnings: [{ type: 'price_changed' }] }),
    );

    const service = createService(repository);
    const result = await service.reconcileSale('user-1', dto());

    expect(result.replayed).toBe(true);
    expect(repository.insertReconciliation).not.toHaveBeenCalled();
  });

  it('marks unavailable products and excludes them from the server total', async () => {
    const repository = createRepository();
    repository.findReconciliationBySaleId.mockResolvedValue(null);
    repository.findProductsByIds.mockResolvedValue([
      {
        id: PRODUCT_ID,
        name: 'Pollo',
        price: '10.00',
        stock: 5,
        deleted_at: new Date(),
        is_visible_menu: false,
        is_supply: false,
      },
    ]);
    repository.findRecipesByIds.mockResolvedValue([]);
    repository.findRecipeStockByIds.mockResolvedValue([]);
    repository.insertReconciliation.mockImplementation(async (input) =>
      savedRow({
        total: input.total,
        server_total: input.serverTotal,
        warnings: input.warnings,
      }),
    );

    const service = createService(repository);
    const result = await service.reconcileSale('user-1', dto());

    expect(result.serverTotal).toBe(0);
    expect(result.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'unavailable',
          itemId: PRODUCT_ID,
        }),
      ]),
    );
  });

  it('checks recipe stock and price', async () => {
    const repository = createRepository();
    repository.findReconciliationBySaleId.mockResolvedValue(null);
    repository.findProductsByIds.mockResolvedValue([]);
    repository.findRecipesByIds.mockResolvedValue([
      {
        id: RECIPE_ID,
        name: 'Combo',
        selling_price: '22.00',
        deleted_at: null,
      },
    ]);
    repository.findRecipeStockByIds.mockResolvedValue([
      { id: RECIPE_ID, stock: 1 },
    ]);
    repository.insertReconciliation.mockImplementation(async (input) =>
      savedRow({
        total: input.total,
        server_total: input.serverTotal,
        warnings: input.warnings,
      }),
    );

    const service = createService(repository);
    const result = await service.reconcileSale(
      'user-1',
      dto({
        items: [
          { type: 'recipe', id: RECIPE_ID, quantity: 2, price: 20 },
        ],
        total: 40,
      }),
    );

    expect(result.serverTotal).toBe(44);
    expect(result.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'price_changed',
          itemId: RECIPE_ID,
          serverPrice: 22,
        }),
        expect.objectContaining({
          type: 'out_of_stock',
          itemId: RECIPE_ID,
          serverStock: 1,
        }),
      ]),
    );
  });
});