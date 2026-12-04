import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { MenuService } from './menu.service.js';

const ORDER_ID = '33333333-3333-4333-8333-333333333333';
const TABLE_ID = 5;
const PRODUCT_ID = '11111111-1111-4111-8111-111111111111';

const cashierUser = { id: 'user-cashier', role: 'cashier' as const };
const kitchenUser = { id: 'user-kitchen', role: 'kitchen' as const };
const adminUser = { id: 'user-admin', role: 'admin' as const };

function orderRow(overrides: Record<string, any> = {}) {
  return {
    id: ORDER_ID,
    order_number: '10',
    client_id: null,
    customer_name: 'Cliente',
    customer_phone: '3001234567',
    delivery_type: 'mesa',
    delivery_address: null,
    comments: null,
    total_price: '25.00',
    status: 'pending',
    kitchen_status: 'unseen',
    cashier_status: 'pending',
    created_at: new Date('2026-12-03T12:00:00.000Z'),
    table_id: TABLE_ID,
    origin: 'caja',
    ...overrides,
  };
}

function createRepository() {
  return {
    findOrdersByStatus: vi.fn(),
    findOrderByIdWithItems: vi.fn(),
    findOrderForUpdate: vi.fn(),
    updateOrderStatus: vi.fn(),
    releaseTable: vi.fn(),
    findTables: vi.fn(),
    updateTableStatusById: vi.fn(),
    updateTableStatus: vi.fn(),
  };
}

function createService(repository: any) {
  return new MenuService(repository, {
    transaction: vi.fn(async (callback: (manager: unknown) => unknown) =>
      callback({}),
    ),
  } as any);
}

describe('MenuService.orders', () => {
  let repository: ReturnType<typeof createRepository>;
  let service: MenuService;

  beforeEach(() => {
    repository = createRepository();
    service = createService(repository);
  });

  it('lista pedidos con sus items', async () => {
    repository.findOrdersByStatus.mockResolvedValue([
      orderRow({
        order_items: [
          {
            id: '55555555-5555-4555-8555-555555555555',
            product_id: PRODUCT_ID,
            recipe_id: null,
            quantity: 2,
            price_at_time: 10,
            products: { name: 'Pollo' },
            recipes: null,
          },
        ],
      }),
    ]);

    const result = await service.getOrdersByStatus('pending', 20);

    expect(repository.findOrdersByStatus).toHaveBeenCalledWith('pending', 20);
    expect(result).toHaveLength(1);
    expect(result[0].orderId).toBe(ORDER_ID);
    expect(result[0].items).toHaveLength(1);
    expect(result[0].items[0]).toMatchObject({
      productId: PRODUCT_ID,
      quantity: 2,
      priceAtTime: 10,
      productName: 'Pollo',
    });
  });

  it('falla si el pedido no existe', async () => {
    repository.findOrderByIdWithItems.mockResolvedValue(null);

    await expect(service.getOrderById(ORDER_ID)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('es idempotente cuando el estado ya es el objetivo', async () => {
    repository.findOrderForUpdate.mockResolvedValue(
      orderRow({ status: 'accepted' }),
    );

    const result = await service.updateOrderStatus(
      ORDER_ID,
      { status: 'accepted' },
      cashierUser,
    );

    expect(result.status).toBe('accepted');
    expect(repository.updateOrderStatus).not.toHaveBeenCalled();
    expect(repository.releaseTable).not.toHaveBeenCalled();
  });

  it('acepta un pedido con cashier y no libera la mesa', async () => {
    repository.findOrderForUpdate.mockResolvedValue(orderRow({ status: 'pending' }));
    repository.updateOrderStatus.mockResolvedValue(
      orderRow({ status: 'accepted', cashier_status: 'accepted' }),
    );

    const result = await service.updateOrderStatus(
      ORDER_ID,
      { status: 'accepted', cashierStatus: 'accepted' },
      cashierUser,
    );

    expect(result.status).toBe('accepted');
    expect(repository.updateOrderStatus).toHaveBeenCalledWith(
      ORDER_ID,
      'accepted',
      null,
      'accepted',
      expect.anything(),
    );
    expect(repository.releaseTable).not.toHaveBeenCalled();
  });

  it('rechaza transiciones inválidas', async () => {
    repository.findOrderForUpdate.mockResolvedValue(orderRow({ status: 'pending' }));

    await expect(
      service.updateOrderStatus(ORDER_ID, { status: 'ready' }, cashierUser),
    ).rejects.toThrow(ConflictException);
    expect(repository.updateOrderStatus).not.toHaveBeenCalled();
  });

  it('la cocina no puede aceptar ni entregar', async () => {
    repository.findOrderForUpdate.mockResolvedValue(orderRow({ status: 'pending' }));

    await expect(
      service.updateOrderStatus(ORDER_ID, { status: 'accepted' }, kitchenUser),
    ).rejects.toThrow(ForbiddenException);

    repository.findOrderForUpdate.mockResolvedValue(orderRow({ status: 'ready' }));

    await expect(
      service.updateOrderStatus(ORDER_ID, { status: 'delivered' }, kitchenUser),
    ).rejects.toThrow(ForbiddenException);
  });

  it('la cocina no puede actualizar el estado de caja', async () => {
    repository.findOrderForUpdate.mockResolvedValue(orderRow({ status: 'accepted' }));

    await expect(
      service.updateOrderStatus(
        ORDER_ID,
        { status: 'preparing', cashierStatus: 'accepted' },
        kitchenUser,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(repository.updateOrderStatus).not.toHaveBeenCalled();
  });

  it('la cocina no puede actualizar el estado de caja aunque el estado sea el mismo', async () => {
    repository.findOrderForUpdate.mockResolvedValue(
      orderRow({ status: 'accepted' }),
    );

    await expect(
      service.updateOrderStatus(
        ORDER_ID,
        { status: 'accepted', cashierStatus: 'accepted' },
        kitchenUser,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(repository.updateOrderStatus).not.toHaveBeenCalled();
  });

  it('libera la mesa al entregar', async () => {
    repository.findOrderForUpdate.mockResolvedValue(
      orderRow({ status: 'ready', table_id: TABLE_ID }),
    );
    repository.updateOrderStatus.mockResolvedValue(
      orderRow({ status: 'delivered' }),
    );

    const result = await service.updateOrderStatus(
      ORDER_ID,
      { status: 'delivered' },
      cashierUser,
    );

    expect(result.status).toBe('delivered');
    expect(repository.releaseTable).toHaveBeenCalledWith(TABLE_ID, expect.anything());
  });

  it('libera la mesa al cancelar', async () => {
    repository.findOrderForUpdate.mockResolvedValue(
      orderRow({ status: 'pending', table_id: TABLE_ID }),
    );
    repository.updateOrderStatus.mockResolvedValue(
      orderRow({ status: 'cancelled' }),
    );

    await service.updateOrderStatus(
      ORDER_ID,
      { status: 'cancelled' },
      cashierUser,
    );

    expect(repository.releaseTable).toHaveBeenCalledWith(TABLE_ID, expect.anything());
  });

  it('actualiza el estado de cocina', async () => {
    repository.findOrderForUpdate.mockResolvedValue(
      orderRow({ status: 'accepted' }),
    );
    repository.updateOrderStatus.mockResolvedValue(
      orderRow({ status: 'accepted', kitchen_status: 'ready' }),
    );

    const result = await service.updateKitchenStatus(ORDER_ID, 'ready');

    expect(result.kitchenStatus).toBe('ready');
    expect(repository.updateOrderStatus).toHaveBeenCalledWith(
      ORDER_ID,
      'accepted',
      'ready',
      null,
      expect.anything(),
    );
  });

  it('actualiza el estado de caja para cashier y lo prohíbe a kitchen', async () => {
    repository.findOrderForUpdate.mockResolvedValue(
      orderRow({ status: 'pending' }),
    );
    repository.updateOrderStatus.mockResolvedValue(
      orderRow({ status: 'pending', cashier_status: 'accepted' }),
    );

    const result = await service.updateCashierStatus(
      ORDER_ID,
      'accepted',
      cashierUser,
    );

    expect(result.cashierStatus).toBe('accepted');

    await expect(
      service.updateCashierStatus(ORDER_ID, 'accepted', kitchenUser),
    ).rejects.toThrow(ForbiddenException);
    expect(repository.findOrderForUpdate).toHaveBeenCalledTimes(1);
  });

  it('lista mesas', async () => {
    repository.findTables.mockResolvedValue([
      {
        id: 1,
        number_mesa: 1,
        status: 'libre',
        created_at: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);

    const result = await service.getTables();

    expect(result).toEqual([
      {
        id: 1,
        numberMesa: 1,
        status: 'libre',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);
  });

  it('actualiza una mesa o falla si no existe', async () => {
    repository.updateTableStatusById.mockResolvedValue({
      id: 1,
      number_mesa: 1,
      status: 'ocupada',
      created_at: null,
    });

    await expect(
      service.updateTableStatusById(1, 'ocupada'),
    ).resolves.toEqual({
      id: 1,
      numberMesa: 1,
      status: 'ocupada',
      createdAt: null,
    });

    repository.updateTableStatusById.mockResolvedValue(null);

    await expect(
      service.updateTableStatusById(2, 'libre'),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('MenuService.roles de administrador', () => {
  it('permite cancelar a admin', async () => {
    const repository = createRepository();
    repository.findOrderForUpdate.mockResolvedValue(
      orderRow({ status: 'ready', table_id: TABLE_ID }),
    );
    repository.updateOrderStatus.mockResolvedValue(
      orderRow({ status: 'cancelled' }),
    );
    const service = createService(repository);

    await service.updateOrderStatus(
      ORDER_ID,
      { status: 'cancelled' },
      adminUser,
    );

    expect(repository.releaseTable).toHaveBeenCalledWith(TABLE_ID, expect.anything());
  });
});