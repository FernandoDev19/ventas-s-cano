import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { CashierService } from './cashier.service.js';
import type {
  CashMovementRow,
  DeliveryRow,
  SaleWithItemsRow,
  ShiftRow,
} from './cashier.repository.js';

const PRODUCT_ID = '11111111-1111-4111-8111-111111111111';
const RECIPE_ID = '22222222-2222-4222-8222-222222222222';
const INGREDIENT_PRODUCT_ID = '33333333-3333-4333-8333-333333333333';
const SALE_ID = '44444444-4444-4444-8444-444444444444';
const SHIFT_ID = '55555555-5555-4555-8555-555555555555';
const DELIVERY_ID = '66666666-6666-4666-8666-666666666666';
const MOVEMENT_ID = '77777777-7777-4777-8777-777777777777';

const shiftRow = (overrides: Record<string, any> = {}): ShiftRow =>
  ({
    id: SHIFT_ID,
    opening_date: '2026-12-03',
    opening_time: '08:00',
    opening_balance: '100.00',
    closing_date: null,
    closing_time: null,
    expected_total: null,
    actual_total: null,
    difference: null,
    status: 'open',
    notes: null,
    summary: null,
    created_at: new Date('2026-12-03T13:00:00.000Z'),
    updated_at: new Date('2026-12-03T13:00:00.000Z'),
    deleted_at: null,
    ...overrides,
  }) as ShiftRow;

const productRow = (overrides: Record<string, any> = {}) => ({
  id: PRODUCT_ID,
  name: 'Pollo',
  price: '10.00',
  cost: '3.00',
  stock: 5,
  deleted_at: null,
  is_supply: false,
  is_visible_menu: true,
  ...overrides,
});

const recipeRow = (overrides: Record<string, any> = {}) => ({
  id: RECIPE_ID,
  name: 'Combo',
  selling_price: '20.00',
  deleted_at: null,
  ...overrides,
});

const saleRow = (overrides: Record<string, any> = {}): SaleWithItemsRow =>
  ({
    id: SALE_ID,
    total: '20.00',
    delivery_fee: '0.00',
    note: null,
    is_debt: false,
    debt_amount: '0.00',
    debt_date: null,
    payment_method: 'cash',
    client_id: null,
    status: 'active',
    cancel_reason: null,
    edit_reason: null,
    source_order_id: null,
    created_at: new Date('2026-12-03T13:00:00.000Z'),
    updated_at: new Date('2026-12-03T13:00:00.000Z'),
    deleted_at: null,
    client_name: null,
    client_phone: null,
    items: [],
    ...overrides,
  }) as SaleWithItemsRow;

const deliveryRow = (overrides: Record<string, any> = {}): DeliveryRow =>
  ({
    id: DELIVERY_ID,
    sale_id: SALE_ID,
    order_id: null,
    customer_name: 'Cliente',
    customer_phone: '3001234567',
    address: 'Calle 1',
    neighborhood: null,
    status: 'pendiente',
    courier: null,
    tip: '0.00',
    collect_mode: 'pagado',
    pay_method: null,
    cash_given: null,
    dispatched_at: null,
    delivered_at: null,
    cash_settled: false,
    notes: null,
    created_at: new Date('2026-12-03T13:00:00.000Z'),
    updated_at: new Date('2026-12-03T13:00:00.000Z'),
    deleted_at: null,
    total: '20.00',
    delivery_fee: '0.00',
    is_debt: false,
    sale_note: null,
    ...overrides,
  }) as DeliveryRow;

const movementRow = (overrides: Record<string, any> = {}): CashMovementRow =>
  ({
    id: '77777777-7777-4777-8777-777777777777',
    shift_id: SHIFT_ID,
    type: 'entry',
    description: 'Compra',
    amount: '50.00',
    created_at: new Date('2026-12-03T13:00:00.000Z'),
    notes: null,
    method: 'efectivo',
    deleted_at: null,
    ...overrides,
  }) as CashMovementRow;

function createRepository() {
  return {
    findOpenShift: vi.fn(),
    findOpenShiftForUpdate: vi.fn(),
    findShiftById: vi.fn(),
    findShiftHistory: vi.fn(),
    lockShiftCreation: vi.fn(),
    findShiftForUpdate: vi.fn(),
    insertShift: vi.fn(),
    closeShift: vi.fn(),
    lockProductsByIds: vi.fn(),
    lockRecipesByIds: vi.fn(),
    findRecipeIngredients: vi.fn(),
    findSaleById: vi.fn(),
    findSaleForUpdate: vi.fn(),
    findSaleByIdWithItems: vi.fn(),
    findSales: vi.fn(),
    insertSale: vi.fn(),
    insertSaleProduct: vi.fn(),
    insertSaleRecipe: vi.fn(),
    findSaleItems: vi.fn(),
    softDeleteSaleItems: vi.fn(),
    updateSale: vi.fn(),
    cancelSale: vi.fn(),
    markSalePaid: vi.fn(),
    adjustProductStock: vi.fn(),
    adjustRecipeStock: vi.fn(),
    findDeliveryById: vi.fn(),
    findDeliveryForUpdate: vi.fn(),
    findDeliveryBySaleId: vi.fn(),
    findDeliveries: vi.fn(),
    insertDelivery: vi.fn(),
    dispatchDelivery: vi.fn(),
    markDeliveryDelivered: vi.fn(),
    settleDelivery: vi.fn(),
    cancelDelivery: vi.fn(),
    insertMovement: vi.fn(),
    findMovementById: vi.fn(),
    findMovementsByShift: vi.fn(),
    sumSalesForRange: vi.fn(),
    sumExpensesForShift: vi.fn(),
    sumMovementsForShift: vi.fn(),
  };
}

function createService(repository: ReturnType<typeof createRepository>) {
  const manager = { query: vi.fn() };
  const dataSource = {
    transaction: vi.fn(async (callback: (manager: unknown) => unknown) =>
      callback(manager),
    ),
  };
  return new CashierService(repository as any, dataSource as any);
}

function createSaleDto(overrides: Record<string, any> = {}) {
  return {
    items: [{ type: 'product', id: PRODUCT_ID, quantity: 2, price: 10 }],
    ...overrides,
  } as any;
}

describe('CashierService.ventas', () => {
  let repository: ReturnType<typeof createRepository>;
  let service: CashierService;

  beforeEach(() => {
    repository = createRepository();
    service = createService(repository);
    repository.findOpenShiftForUpdate.mockResolvedValue(shiftRow());
    repository.lockRecipesByIds.mockResolvedValue([]);
    repository.findRecipeIngredients.mockResolvedValue([]);
    repository.lockProductsByIds.mockResolvedValue([productRow()]);
    repository.findSaleByIdWithItems.mockImplementation(async (id: string) =>
      saleRow({ id, items: [] }),
    );
  });

  it('crea la venta, descuenta stock y calcula el total con la tarifa de domicilio', async () => {
    repository.insertSale.mockImplementation(async (_manager: any, input: any) =>
      saleRow({ id: input.id, total: String(input.total), delivery_fee: String(input.deliveryFee) }),
    );
    repository.findSaleByIdWithItems.mockResolvedValue(
      saleRow({
        id: SALE_ID,
        total: '25.00',
        delivery_fee: '5.00',
        items: [
          {
            id: '88888888-8888-4888-8888-888888888888',
            type: 'product',
            product_id: PRODUCT_ID,
            recipe_id: null,
            name: 'Pollo',
            quantity: 2,
            price: '10.00',
            cost: '3.00',
          },
        ],
      }),
    );

    const result = await service.createSale(
      createSaleDto({ deliveryFee: 5, total: 25 }),
    );

    expect(result.total).toBe(25);
    expect(result.deliveryFee).toBe(5);
    expect(repository.insertSale).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        total: 25,
        deliveryFee: 5,
        isDebt: false,
        debtAmount: 0,
        paymentMethod: 'cash',
      }),
    );
    expect(repository.adjustProductStock).toHaveBeenCalledWith(
      PRODUCT_ID,
      -2,
      expect.anything(),
    );
    expect(repository.insertSaleProduct).toHaveBeenCalledTimes(1);
  });

  it('crea una venta con receta y descuenta los ingredientes', async () => {
    repository.lockRecipesByIds.mockResolvedValue([recipeRow()]);
    repository.findRecipeIngredients.mockResolvedValue([
      { recipe_id: RECIPE_ID, product_id: INGREDIENT_PRODUCT_ID, quantity: 2 },
    ]);
    repository.lockProductsByIds.mockResolvedValue([
      productRow({ id: INGREDIENT_PRODUCT_ID, stock: 10, price: '1.00', cost: '0.50' }),
    ]);
    repository.insertSale.mockImplementation(async (_manager: any, input: any) =>
      saleRow({ id: input.id, total: String(input.total) }),
    );
    repository.findSaleByIdWithItems.mockResolvedValue(
      saleRow({
        id: SALE_ID,
        total: '20.00',
        items: [
          {
            id: '99999999-9999-4999-8999-999999999999',
            type: 'recipe',
            product_id: null,
            recipe_id: RECIPE_ID,
            name: 'Combo',
            quantity: 1,
            price: '20.00',
            cost: '1.00',
          },
        ],
      }),
    );

    const result = await service.createSale(
      createSaleDto({
        items: [{ type: 'recipe', id: RECIPE_ID, quantity: 1, price: 20 }],
      }),
    );

    expect(result.items[0]).toMatchObject({ type: 'recipe', recipeId: RECIPE_ID });
    expect(repository.adjustRecipeStock).toHaveBeenCalledWith(
      RECIPE_ID,
      1,
      -1,
      expect.anything(),
    );
    expect(repository.adjustProductStock).not.toHaveBeenCalled();
  });

  it('rechaza la venta si no hay turno abierto', async () => {
    repository.findOpenShiftForUpdate.mockResolvedValue(null);

    await expect(service.createSale(createSaleDto())).rejects.toThrow(
      ConflictException,
    );
    expect(repository.insertSale).not.toHaveBeenCalled();
  });

  it('rechaza ítems duplicados', async () => {
    await expect(
      service.createSale(
        createSaleDto({
          items: [
            { type: 'product', id: PRODUCT_ID, quantity: 1, price: 10 },
            { type: 'product', id: PRODUCT_ID, quantity: 1, price: 10 },
          ],
        }),
      ),
    ).rejects.toThrow(BadRequestException);
    expect(repository.insertSale).not.toHaveBeenCalled();
  });

  it('rechaza stock insuficiente de producto', async () => {
    repository.lockProductsByIds.mockResolvedValue([productRow({ stock: 1 })]);

    await expect(service.createSale(createSaleDto())).rejects.toThrow(
      /existencias suficientes/,
    );
    expect(repository.insertSale).not.toHaveBeenCalled();
  });

  it('rechaza stock insuficiente de receta', async () => {
    repository.lockRecipesByIds.mockResolvedValue([recipeRow()]);
    repository.findRecipeIngredients.mockResolvedValue([
      { recipe_id: RECIPE_ID, product_id: INGREDIENT_PRODUCT_ID, quantity: 5 },
    ]);
    repository.lockProductsByIds.mockResolvedValue([
      productRow({ id: INGREDIENT_PRODUCT_ID, stock: 3 }),
    ]);

    await expect(
      service.createSale(
        createSaleDto({
          items: [{ type: 'recipe', id: RECIPE_ID, quantity: 1, price: 20 }],
        }),
      ),
    ).rejects.toThrow(/existencias suficientes/);
  });

  it('rechaza productos eliminados o insumos', async () => {
    repository.lockProductsByIds.mockResolvedValue([
      productRow({ deleted_at: new Date() }),
    ]);
    await expect(service.createSale(createSaleDto())).rejects.toThrow(
      BadRequestException,
    );

    repository.lockProductsByIds.mockResolvedValue([
      productRow({ is_supply: true }),
    ]);
    await expect(service.createSale(createSaleDto())).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rechaza recetas sin ingredientes', async () => {
    repository.lockRecipesByIds.mockResolvedValue([recipeRow()]);
    repository.findRecipeIngredients.mockResolvedValue([]);

    await expect(
      service.createSale(
        createSaleDto({
          items: [{ type: 'recipe', id: RECIPE_ID, quantity: 1, price: 20 }],
        }),
      ),
    ).rejects.toThrow(/no tiene ingredientes/);
  });

  it('rechaza un total que no coincide con los ítems', async () => {
    await expect(
      service.createSale(createSaleDto({ total: 99 })),
    ).rejects.toThrow(/total no coincide/);
    expect(repository.insertSale).not.toHaveBeenCalled();
  });

  it('rechaza un fiado mayor al total', async () => {
    await expect(
      service.createSale(
        createSaleDto({ isDebt: true, debtAmount: 100, total: 20 }),
      ),
    ).rejects.toThrow(/fiado no puede ser mayor/);
  });

  it('rechaza un total cero o negativo', async () => {
    await expect(
      service.createSale(
        createSaleDto({ items: [{ type: 'product', id: PRODUCT_ID, quantity: 1, price: 0 }] }),
      ),
    ).rejects.toThrow(/mayor a cero/);
  });

  it('es idempotente por saleId', async () => {
    const existing = saleRow({ id: SALE_ID, items: [] });
    repository.findSaleByIdWithItems.mockResolvedValue(existing);

    const result = await service.createSale(
      createSaleDto({ saleId: SALE_ID }),
    );

    expect(result.id).toBe(SALE_ID);
    expect(result.total).toBe(20);
    expect(repository.insertSale).not.toHaveBeenCalled();
  });

  it('lista y obtiene ventas', async () => {
    repository.findSales.mockResolvedValue([saleRow({ id: SALE_ID, items: [] })]);
    const rows = await service.getSales({ limit: 10, offset: 0 });
    expect(rows).toHaveLength(1);
    expect(repository.findSales).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 10, offset: 0 }),
    );

    repository.findSaleByIdWithItems.mockImplementation(async (id: string) =>
      id === SALE_ID ? saleRow({ id: SALE_ID }) : null,
    );
    await expect(service.getSale(SALE_ID)).resolves.toMatchObject({ id: SALE_ID });
    await expect(service.getSale('unknown')).rejects.toThrow(NotFoundException);
  });

  it('edita la venta: restaura el stock anterior y descuenta el nuevo', async () => {
    repository.findSaleForUpdate.mockResolvedValue(
      saleRow({ id: SALE_ID, total: '20.00' }),
    );
    repository.findSaleItems.mockResolvedValue([
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        type: 'product',
        product_id: PRODUCT_ID,
        recipe_id: null,
        name: 'Pollo',
        quantity: 2,
        price: '10.00',
        cost: '3.00',
      },
    ]);
    repository.findSaleByIdWithItems
      .mockResolvedValueOnce(
        saleRow({
          id: SALE_ID,
          total: '20.00',
          items: [
            {
              id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
              type: 'product',
              product_id: PRODUCT_ID,
              recipe_id: null,
              name: 'Pollo',
              quantity: 2,
              price: '10.00',
              cost: '3.00',
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        saleRow({
          id: SALE_ID,
          total: '30.00',
          items: [
            {
              id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
              type: 'product',
              product_id: PRODUCT_ID,
              recipe_id: null,
              name: 'Pollo',
              quantity: 3,
              price: '10.00',
              cost: '3.00',
            },
          ],
        }),
      );

    const result = await service.updateSale(SALE_ID, {
      items: [{ type: 'product', id: PRODUCT_ID, quantity: 3, price: 10 }],
    } as any);

    expect(result.total).toBe(30);
    expect(repository.adjustProductStock).toHaveBeenCalledWith(
      PRODUCT_ID,
      2,
      expect.anything(),
    );
    expect(repository.adjustProductStock).toHaveBeenCalledWith(
      PRODUCT_ID,
      -3,
      expect.anything(),
    );
    expect(repository.softDeleteSaleItems).toHaveBeenCalledWith(
      SALE_ID,
      expect.anything(),
    );
  });

  it('edita solo el método de pago sin tocar los ítems', async () => {
    repository.findSaleForUpdate.mockResolvedValue(
      saleRow({ id: SALE_ID, total: '20.00' }),
    );
    repository.findSaleByIdWithItems
      .mockResolvedValueOnce(
        saleRow({
          id: SALE_ID,
          total: '20.00',
          items: [
            {
              id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
              type: 'product',
              product_id: PRODUCT_ID,
              recipe_id: null,
              name: 'Pollo',
              quantity: 2,
              price: '10.00',
              cost: '3.00',
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        saleRow({
          id: SALE_ID,
          total: '20.00',
          payment_method: 'nequi',
          items: [],
        }),
      );

    const result = await service.updateSale(SALE_ID, {
      paymentMethod: 'nequi',
    } as any);

    expect(result.paymentMethod).toBe('nequi');
    expect(repository.adjustProductStock).not.toHaveBeenCalled();
    expect(repository.softDeleteSaleItems).not.toHaveBeenCalled();
  });

  it('rechaza editar una venta cancelada', async () => {
    repository.findSaleForUpdate.mockResolvedValue(
      saleRow({ id: SALE_ID, status: 'cancelled' }),
    );

    await expect(
      service.updateSale(SALE_ID, { paymentMethod: 'nequi' } as any),
    ).rejects.toThrow(ConflictException);
  });

  it('rechaza una edición sin campos', async () => {
    repository.findSaleForUpdate.mockResolvedValue(saleRow({ id: SALE_ID }));

    await expect(service.updateSale(SALE_ID, {} as any)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('cancela la venta y devuelve el stock', async () => {
    repository.findSaleForUpdate.mockResolvedValue(
      saleRow({ id: SALE_ID, total: '20.00' }),
    );
    repository.findSaleItems.mockResolvedValue([
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        type: 'product',
        product_id: PRODUCT_ID,
        recipe_id: null,
        name: 'Pollo',
        quantity: 2,
        price: '10.00',
        cost: '3.00',
      },
    ]);
    repository.findSaleByIdWithItems.mockResolvedValue(
      saleRow({ id: SALE_ID, status: 'cancelled', cancel_reason: 'Cliente pidió' }),
    );

    const result = await service.cancelSale(SALE_ID, {
      reason: 'Cliente pidió',
    } as any);

    expect(result.status).toBe('cancelled');
    expect(repository.adjustProductStock).toHaveBeenCalledWith(
      PRODUCT_ID,
      2,
      expect.anything(),
    );
    expect(repository.cancelSale).toHaveBeenCalledWith(
      SALE_ID,
      expect.anything(),
      'Cliente pidió',
    );
  });

  it('rechaza cancelar una venta ya cancelada', async () => {
    repository.findSaleForUpdate.mockResolvedValue(
      saleRow({ id: SALE_ID, status: 'cancelled' }),
    );

    await expect(service.cancelSale(SALE_ID, {} as any)).rejects.toThrow(
      ConflictException,
    );
  });

  it('cobra la venta, marca el pago y registra el movimiento de caja', async () => {
    repository.findSaleForUpdate.mockResolvedValue(
      saleRow({
        id: SALE_ID,
        is_debt: true,
        debt_amount: '20.00',
        payment_method: 'fiado',
      }),
    );
    repository.markSalePaid.mockImplementation(async (_id: string, _m: any, method: string) =>
      saleRow({ id: SALE_ID, is_debt: false, debt_amount: '0.00', payment_method: method }),
    );
    repository.findSaleByIdWithItems.mockResolvedValue(
      saleRow({ id: SALE_ID, is_debt: false, debt_amount: '0.00', payment_method: 'efectivo' }),
    );

    const result = await service.paySale(SALE_ID, { paymentMethod: 'efectivo' } as any);

    expect(result.isDebt).toBe(false);
    expect(repository.markSalePaid).toHaveBeenCalledWith(
      SALE_ID,
      expect.anything(),
      'efectivo',
    );
    expect(repository.insertMovement).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        type: 'entry',
        amount: 20,
        method: 'efectivo',
        description: expect.stringContaining('Cobro fiado'),
      }),
    );
  });

  it('rechaza cobrar una venta sin saldo de fiado', async () => {
    repository.findSaleForUpdate.mockResolvedValue(
      saleRow({ id: SALE_ID, is_debt: false, debt_amount: '0.00' }),
    );

    await expect(
      service.paySale(SALE_ID, { paymentMethod: 'efectivo' } as any),
    ).rejects.toThrow(ConflictException);
  });

  it('rechaza cobrar sin turno abierto', async () => {
    repository.findSaleForUpdate.mockResolvedValue(
      saleRow({ id: SALE_ID, is_debt: true, debt_amount: '20.00' }),
    );
    repository.findOpenShiftForUpdate.mockResolvedValue(null);

    await expect(
      service.paySale(SALE_ID, { paymentMethod: 'efectivo' } as any),
    ).rejects.toThrow(ConflictException);
  });
});

describe('CashierService.deliveries', () => {
  let repository: ReturnType<typeof createRepository>;
  let service: CashierService;

  beforeEach(() => {
    repository = createRepository();
    service = createService(repository);
    repository.findSaleById.mockResolvedValue(saleRow({ id: SALE_ID }));
    repository.findDeliveryBySaleId.mockResolvedValue(null);
  });

  it('crea un domicilio para una venta activa', async () => {
    repository.insertDelivery.mockImplementation(async (_m: any, input: any) =>
      deliveryRow({ id: input.id, sale_id: input.saleId, tip: String(input.tip) }),
    );
    repository.findDeliveryById.mockResolvedValue(
      deliveryRow({ id: DELIVERY_ID, sale_id: SALE_ID, tip: '2.00' }),
    );

    const result = await service.createDelivery({
      saleId: SALE_ID,
      customerName: 'Cliente',
      customerPhone: '3001234567',
      address: 'Calle 1',
      collectMode: 'contraentrega',
      tip: 2,
    } as any);

    expect(result.status).toBe('pendiente');
    expect(result.tip).toBe(2);
    expect(repository.insertDelivery).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ saleId: SALE_ID, collectMode: 'contraentrega', tip: 2 }),
    );
  });

  it('es idempotente por venta', async () => {
    const existing = deliveryRow({ id: DELIVERY_ID, sale_id: SALE_ID });
    repository.findDeliveryBySaleId.mockResolvedValue(existing);

    const result = await service.createDelivery({
      saleId: SALE_ID,
      customerName: 'Cliente',
      address: 'Calle 1',
      collectMode: 'pagado',
    } as any);

    expect(result.id).toBe(DELIVERY_ID);
    expect(result.saleId).toBe(SALE_ID);
    expect(repository.insertDelivery).not.toHaveBeenCalled();
  });

  it('rechaza crear un domicilio para una venta cancelada', async () => {
    repository.findSaleById.mockResolvedValue(
      saleRow({ id: SALE_ID, status: 'cancelled' }),
    );

    await expect(
      service.createDelivery({
        saleId: SALE_ID,
        customerName: 'Cliente',
        address: 'Calle 1',
        collectMode: 'pagado',
      } as any),
    ).rejects.toThrow(ConflictException);
  });

  it('despacha un domicilio pendiente', async () => {
    repository.findDeliveryForUpdate.mockResolvedValue(
      deliveryRow({ id: DELIVERY_ID, status: 'pendiente' }),
    );
    repository.findDeliveryById.mockResolvedValue(
      deliveryRow({ id: DELIVERY_ID, status: 'en_camino', courier: 'Domiciliario' }),
    );

    const result = await service.dispatchDelivery(DELIVERY_ID, {
      courier: 'Domiciliario',
    } as any);

    expect(result.status).toBe('en_camino');
    expect(repository.dispatchDelivery).toHaveBeenCalledWith(
      DELIVERY_ID,
      expect.anything(),
      'Domiciliario',
    );
  });

  it('rechaza despachar un domicilio que no está pendiente', async () => {
    repository.findDeliveryForUpdate.mockResolvedValue(
      deliveryRow({ id: DELIVERY_ID, status: 'en_camino' }),
    );

    await expect(
      service.dispatchDelivery(DELIVERY_ID, { courier: 'X' } as any),
    ).rejects.toThrow(ConflictException);
  });

  it('marca como entregado sin liquidar', async () => {
    repository.findDeliveryForUpdate.mockResolvedValue(
      deliveryRow({ id: DELIVERY_ID, status: 'en_camino', collect_mode: 'pagado' }),
    );
    repository.findDeliveryById.mockResolvedValue(
      deliveryRow({ id: DELIVERY_ID, status: 'entregado', cash_settled: false }),
    );

    const result = await service.markDeliveryDelivered(DELIVERY_ID, {} as any);

    expect(result.status).toBe('entregado');
    expect(result.cashSettled).toBe(false);
    expect(repository.markDeliveryDelivered).toHaveBeenCalledWith(
      DELIVERY_ID,
      expect.anything(),
      false,
    );
  });

  it('marca como entregado y liquida un contraentrega fiado', async () => {
    repository.findDeliveryForUpdate.mockResolvedValue(
      deliveryRow({
        id: DELIVERY_ID,
        status: 'en_camino',
        collect_mode: 'contraentrega',
        is_debt: true,
      }),
    );
    repository.findSaleForUpdate.mockResolvedValue(
      saleRow({
        id: SALE_ID,
        is_debt: true,
        debt_amount: '40.00',
        payment_method: 'contraentrega',
      }),
    );
    repository.findOpenShiftForUpdate.mockResolvedValue(
      shiftRow({ id: SHIFT_ID, status: 'open' }),
    );
    repository.markSalePaid.mockResolvedValue(
      saleRow({ id: SALE_ID, is_debt: false, debt_amount: '0.00' }),
    );
    repository.insertMovement.mockResolvedValue(movementRow());
    repository.findDeliveryById.mockResolvedValue(
      deliveryRow({
        id: DELIVERY_ID,
        status: 'entregado',
        cash_settled: true,
        collect_mode: 'contraentrega',
        is_debt: false,
      }),
    );

    const result = await service.markDeliveryDelivered(DELIVERY_ID, {
      settleMethod: 'efectivo',
    } as any);

    expect(result.cashSettled).toBe(true);
    expect(repository.markSalePaid).toHaveBeenCalledWith(
      SALE_ID,
      expect.anything(),
      'efectivo',
    );
    expect(repository.insertMovement).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        shiftId: SHIFT_ID,
        type: 'entry',
        description: `Cobro contraentrega #${SALE_ID.slice(0, 8)}`,
        amount: 40,
        method: 'efectivo',
      }),
    );
    expect(repository.settleDelivery).toHaveBeenCalledWith(
      DELIVERY_ID,
      expect.anything(),
      'efectivo',
    );
  });

  it('marca como entregado y liquida un domicilio pagado sin tocar la venta', async () => {
    repository.findDeliveryForUpdate.mockResolvedValue(
      deliveryRow({
        id: DELIVERY_ID,
        status: 'en_camino',
        collect_mode: 'pagado',
        is_debt: false,
      }),
    );
    repository.findDeliveryById.mockResolvedValue(
      deliveryRow({
        id: DELIVERY_ID,
        status: 'entregado',
        cash_settled: true,
        collect_mode: 'pagado',
        is_debt: false,
      }),
    );

    const result = await service.markDeliveryDelivered(DELIVERY_ID, {
      settleMethod: 'efectivo',
    } as any);

    expect(result.cashSettled).toBe(true);
    expect(repository.findSaleForUpdate).not.toHaveBeenCalled();
    expect(repository.markSalePaid).not.toHaveBeenCalled();
    expect(repository.insertMovement).not.toHaveBeenCalled();
  });

  it('rechaza marcar como entregado algo que no está en ruta', async () => {
    repository.findDeliveryForUpdate.mockResolvedValue(
      deliveryRow({ id: DELIVERY_ID, status: 'pendiente' }),
    );

    await expect(
      service.markDeliveryDelivered(DELIVERY_ID, {} as any),
    ).rejects.toThrow(ConflictException);
  });

  it('liquidar un domicilio entregado contraentrega y cobra la venta', async () => {
    repository.findDeliveryForUpdate.mockResolvedValue(
      deliveryRow({
        id: DELIVERY_ID,
        status: 'entregado',
        cash_settled: false,
        collect_mode: 'contraentrega',
        is_debt: true,
      }),
    );
    repository.findSaleForUpdate.mockResolvedValue(
      saleRow({
        id: SALE_ID,
        is_debt: true,
        debt_amount: '40.00',
        payment_method: 'contraentrega',
      }),
    );
    repository.findOpenShiftForUpdate.mockResolvedValue(
      shiftRow({ id: SHIFT_ID, status: 'open' }),
    );
    repository.markSalePaid.mockResolvedValue(
      saleRow({ id: SALE_ID, is_debt: false, debt_amount: '0.00' }),
    );
    repository.insertMovement.mockResolvedValue(movementRow());
    repository.findDeliveryById.mockResolvedValue(
      deliveryRow({
        id: DELIVERY_ID,
        status: 'entregado',
        cash_settled: true,
        collect_mode: 'contraentrega',
        is_debt: false,
      }),
    );

    const result = await service.settleDelivery(DELIVERY_ID, {
      method: 'nequi',
    } as any);

    expect(result.cashSettled).toBe(true);
    expect(repository.markSalePaid).toHaveBeenCalledWith(
      SALE_ID,
      expect.anything(),
      'nequi',
    );
    expect(repository.insertMovement).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        shiftId: SHIFT_ID,
        type: 'entry',
        description: `Cobro contraentrega #${SALE_ID.slice(0, 8)}`,
        amount: 40,
        method: 'nequi',
      }),
    );
  });

  it('liquidar un domicilio contraentrega sin fiado no registra movimiento ni turno', async () => {
    repository.findDeliveryForUpdate.mockResolvedValue(
      deliveryRow({
        id: DELIVERY_ID,
        status: 'entregado',
        cash_settled: false,
        collect_mode: 'contraentrega',
        is_debt: false,
      }),
    );
    repository.findSaleForUpdate.mockResolvedValue(
      saleRow({ id: SALE_ID, is_debt: false, debt_amount: '0.00' }),
    );
    repository.findDeliveryById.mockResolvedValue(
      deliveryRow({
        id: DELIVERY_ID,
        status: 'entregado',
        cash_settled: true,
        collect_mode: 'contraentrega',
        is_debt: false,
      }),
    );

    const result = await service.settleDelivery(DELIVERY_ID, {
      method: 'efectivo',
    } as any);

    expect(result.cashSettled).toBe(true);
    expect(repository.findOpenShiftForUpdate).not.toHaveBeenCalled();
    expect(repository.markSalePaid).not.toHaveBeenCalled();
    expect(repository.insertMovement).not.toHaveBeenCalled();
  });

  it('rechaza liquidar un domicilio no contraentrega', async () => {
    repository.findDeliveryForUpdate.mockResolvedValue(
      deliveryRow({
        id: DELIVERY_ID,
        status: 'entregado',
        cash_settled: false,
        collect_mode: 'pagado',
      }),
    );

    await expect(
      service.settleDelivery(DELIVERY_ID, { method: 'efectivo' } as any),
    ).rejects.toThrow(ConflictException);
  });

  it('cancela el domicilio, la venta, devuelve el stock y cancela la orden', async () => {
    repository.findDeliveryForUpdate.mockResolvedValue(
      deliveryRow({
        id: DELIVERY_ID,
        status: 'en_camino',
        sale_id: SALE_ID,
        order_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      }),
    );
    repository.findSaleForUpdate.mockResolvedValue(
      saleRow({ id: SALE_ID, status: 'active' }),
    );
    repository.findSaleItems.mockResolvedValue([
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        type: 'product',
        product_id: PRODUCT_ID,
        recipe_id: null,
        name: 'Pollo',
        quantity: 2,
        price: '10.00',
        cost: '3.00',
      },
    ]);
    repository.findDeliveryById.mockResolvedValue(
      deliveryRow({ id: DELIVERY_ID, status: 'cancelado' }),
    );

    const result = await service.cancelDelivery(DELIVERY_ID, {
      reason: 'Cliente canceló',
    } as any);

    expect(result.status).toBe('cancelado');
    expect(repository.adjustProductStock).toHaveBeenCalledWith(
      PRODUCT_ID,
      2,
      expect.anything(),
    );
    expect(repository.cancelSale).toHaveBeenCalledWith(
      SALE_ID,
      expect.anything(),
      'Cliente canceló',
    );
  });

  it('rechaza cancelar un domicilio entregado', async () => {
    repository.findDeliveryForUpdate.mockResolvedValue(
      deliveryRow({ id: DELIVERY_ID, status: 'entregado' }),
    );

    await expect(
      service.cancelDelivery(DELIVERY_ID, { reason: 'x' } as any),
    ).rejects.toThrow(ConflictException);
  });
});

describe('CashierService.turnos y movimientos', () => {
  let repository: ReturnType<typeof createRepository>;
  let service: CashierService;

  beforeEach(() => {
    repository = createRepository();
    service = createService(repository);
    repository.findOpenShiftForUpdate.mockResolvedValue(shiftRow());
    repository.findShiftForUpdate.mockResolvedValue(shiftRow());
    repository.findShiftById.mockResolvedValue(shiftRow());
    repository.findMovementsByShift.mockResolvedValue([]);
    repository.sumSalesForRange.mockResolvedValue({
      gross: '0',
      fiado: '0',
      route: '0',
      cash: '0',
      nequi: '0',
      other: '0',
    });
    repository.sumExpensesForShift.mockResolvedValue({
      cash: '0',
      nequi: '0',
      other: '0',
    });
    repository.sumMovementsForShift.mockResolvedValue({ cash: '0', nequi: '0' });
  });

  it('abre un turno con la base de caja', async () => {
    repository.findOpenShiftForUpdate.mockResolvedValue(null);
    repository.insertShift.mockImplementation(async (_m: any, input: any) =>
      shiftRow({ opening_balance: String(input.openingBalance) }),
    );

    const result = await service.openShift({ openingBalance: 100 } as any);

    expect(result.status).toBe('open');
    expect(result.openingBalance).toBe(100);
    expect(repository.insertShift).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ openingBalance: 100 }),
    );
  });

  it('rechaza abrir un turno si ya existe uno abierto', async () => {
    repository.findOpenShiftForUpdate.mockResolvedValue(shiftRow());

    await expect(service.openShift({ openingBalance: 100 } as any)).rejects.toThrow(
      ConflictException,
    );
    expect(repository.insertShift).not.toHaveBeenCalled();
  });

  it('abre un turno con el ID recibido y es idempotente al reenviar el mismo ID', async () => {
    repository.findOpenShiftForUpdate.mockResolvedValue(null);
    repository.findShiftById.mockResolvedValue(null);
    repository.insertShift.mockImplementation(async (_m: any, input: any) =>
      shiftRow({ id: input.id, opening_balance: String(input.openingBalance) }),
    );

    const result = await service.openShift({
      openingBalance: 100,
      id: SHIFT_ID,
    } as any);

    expect(result.id).toBe(SHIFT_ID);
    expect(repository.insertShift).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: SHIFT_ID }),
    );

    repository.findOpenShiftForUpdate.mockResolvedValue(
      shiftRow({ id: SHIFT_ID }),
    );
    const replay = await service.openShift({
      openingBalance: 100,
      id: SHIFT_ID,
    } as any);

    expect(replay.replayed).toBe(true);
    expect(repository.insertShift).toHaveBeenCalledTimes(1);
  });

  it('rechaza abrir un turno con un ID ya usado por un turno cerrado', async () => {
    repository.findOpenShiftForUpdate.mockResolvedValue(null);
    repository.findShiftById.mockResolvedValue(
      shiftRow({ status: 'closed' }),
    );

    await expect(
      service.openShift({ openingBalance: 100, id: SHIFT_ID } as any),
    ).rejects.toThrow(ConflictException);
    expect(repository.insertShift).not.toHaveBeenCalled();
  });

  it('devuelve el turno abierto con sus totales', async () => {
    repository.findOpenShift.mockResolvedValue(shiftRow());

    const result = await service.getCurrentShift();

    expect(result).not.toBeNull();
    expect(result?.status).toBe('open');
    expect(result?.totals?.openingBalance).toBe(100);
  });

  it('devuelve null si no hay turno abierto', async () => {
    repository.findOpenShift.mockResolvedValue(null);

    await expect(service.getCurrentShift()).resolves.toBeNull();
  });

  it('cierra el turno con el arqueo y la diferencia', async () => {
    repository.findShiftForUpdate.mockResolvedValue(
      shiftRow({ opening_balance: '100.00' }),
    );
    repository.sumSalesForRange.mockResolvedValue({
      gross: '50.00',
      fiado: '0',
      route: '0',
      cash: '50.00',
      nequi: '0',
      other: '0',
    });
    repository.sumExpensesForShift.mockResolvedValue({
      cash: '10.00',
      nequi: '0',
      other: '0',
    });
    repository.sumMovementsForShift.mockResolvedValue({ cash: '5.00', nequi: '0' });
    repository.closeShift.mockImplementation(async (_id: string, _m: any, values: any) =>
      shiftRow({
        status: 'closed',
        closing_date: '2026-12-03',
        closing_time: '12:00',
        expected_total: String(values.expectedTotal),
        actual_total: String(values.actualTotal),
        difference: String(values.difference),
      }),
    );

    const result = await service.closeShift(SHIFT_ID, {
      actual: { cash: 140, nequi: 0 },
    } as any);

    // Esperado efectivo: 100 + 50 - 10 + 5 = 145; contado: 140; diferencia: -5
    expect(result.expectedTotal).toBe(145);
    expect(result.actualTotal).toBe(140);
    expect(result.difference).toBe(-5);
    expect(repository.closeShift).toHaveBeenCalledWith(
      SHIFT_ID,
      expect.anything(),
      expect.objectContaining({
        expectedTotal: 145,
        actualTotal: 140,
        difference: -5,
      }),
    );
  });

  it('es idempotente al cerrar un turno ya cerrado', async () => {
    repository.findShiftForUpdate.mockResolvedValue(
      shiftRow({ status: 'closed', expected_total: '100.00' }),
    );
    repository.findShiftById.mockResolvedValue(
      shiftRow({ status: 'closed', expected_total: '100.00' }),
    );

    const result = await service.closeShift(SHIFT_ID, {
      actual: { cash: 100, nequi: 0 },
    } as any);

    expect(result.replayed).toBe(true);
    expect(repository.closeShift).not.toHaveBeenCalled();
  });

  it('rechaza cerrar un turno inexistente', async () => {
    repository.findShiftForUpdate.mockResolvedValue(null);

    await expect(
      service.closeShift(SHIFT_ID, { actual: { cash: 0, nequi: 0 } } as any),
    ).rejects.toThrow(NotFoundException);
  });

  it('registra un movimiento en un turno abierto', async () => {
    repository.insertMovement.mockImplementation(async (_m: any, input: any) =>
      movementRow({ amount: String(input.amount), type: input.type }),
    );

    const result = await service.createMovement(SHIFT_ID, {
      type: 'entry',
      description: 'Compra de hielo',
      amount: 50,
    } as any);

    expect(result.amount).toBe(50);
    expect(repository.insertMovement).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ type: 'entry', amount: 50, method: 'efectivo' }),
    );
  });

  it('registra un movimiento con el ID recibido y es idempotente al reenviar el mismo ID', async () => {
    repository.findMovementById.mockResolvedValue(null);
    repository.insertMovement.mockImplementation(async (_m: any, input: any) =>
      movementRow({ id: input.id, amount: String(input.amount) }),
    );

    const result = await service.createMovement(SHIFT_ID, {
      type: 'entry',
      description: 'Compra de hielo',
      amount: 50,
      id: MOVEMENT_ID,
    } as any);

    expect(result.id).toBe(MOVEMENT_ID);
    expect(repository.insertMovement).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: MOVEMENT_ID }),
    );

    repository.findMovementById.mockResolvedValue(
      movementRow({ id: MOVEMENT_ID }),
    );
    const replay = await service.createMovement(SHIFT_ID, {
      type: 'entry',
      description: 'Compra de hielo',
      amount: 50,
      id: MOVEMENT_ID,
    } as any);

    expect(replay.id).toBe(MOVEMENT_ID);
    expect(repository.insertMovement).toHaveBeenCalledTimes(1);
  });

  it('rechaza un movimiento cuyo ID pertenece a otro turno', async () => {
    repository.findMovementById.mockResolvedValue(
      movementRow({ id: MOVEMENT_ID, shift_id: 'otro-turno' }),
    );

    await expect(
      service.createMovement(SHIFT_ID, {
        type: 'entry',
        description: 'x',
        amount: 10,
        id: MOVEMENT_ID,
      } as any),
    ).rejects.toThrow(ConflictException);
    expect(repository.insertMovement).not.toHaveBeenCalled();
  });

  it('rechaza un movimiento en un turno cerrado', async () => {
    repository.findShiftForUpdate.mockResolvedValue(
      shiftRow({ status: 'closed' }),
    );

    await expect(
      service.createMovement(SHIFT_ID, {
        type: 'entry',
        description: 'x',
        amount: 10,
      } as any),
    ).rejects.toThrow(ConflictException);
  });

  it('rechaza un movimiento en un turno inexistente', async () => {
    repository.findShiftForUpdate.mockResolvedValue(null);

    await expect(
      service.createMovement(SHIFT_ID, {
        type: 'entry',
        description: 'x',
        amount: 10,
      } as any),
    ).rejects.toThrow(NotFoundException);
  });

  it('lista los movimientos de un turno', async () => {
    repository.findShiftById.mockResolvedValue(shiftRow());
    repository.findMovementsByShift.mockResolvedValue([movementRow()]);

    const result = await service.listMovements(SHIFT_ID, { limit: 10, offset: 0 });

    expect(result).toHaveLength(1);
    expect(result[0].description).toBe('Compra');
  });

  it('rechaza listar movimientos de un turno inexistente', async () => {
    repository.findShiftById.mockResolvedValue(null);

    await expect(
      service.listMovements(SHIFT_ID, { limit: 10, offset: 0 }),
    ).rejects.toThrow(NotFoundException);
  });
});