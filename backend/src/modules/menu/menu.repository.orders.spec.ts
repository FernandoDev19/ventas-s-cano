import { MenuRepository } from './repositories/menu.repository.js';

const ORDER_ID = '33333333-3333-4333-8333-333333333333';
const TABLE_ID = 5;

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
  const manager = { query: vi.fn() };
  const dataSource = {
    query: vi.fn(),
    transaction: vi.fn(async (callback: (manager: unknown) => unknown) =>
      callback(manager),
    ),
  };
  return {
    repository: new MenuRepository(dataSource as any),
    dataSource,
    manager,
  };
}

describe('MenuRepository.orders', () => {
  it('actualiza estado y sub-estados', async () => {
    const { repository, manager } = createRepository();
    const updated = orderRow({ status: 'accepted', cashier_status: 'accepted' });
    manager.query.mockResolvedValue([updated]);

    const result = await repository.updateOrderStatus(
      ORDER_ID,
      'accepted',
      null,
      'accepted',
      manager as any,
    );

    expect(result).toEqual(updated);
    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE orders'),
      [ORDER_ID, 'accepted', null, 'accepted'],
    );
  });

  it('libera la mesa', async () => {
    const { repository, manager } = createRepository();
    manager.query.mockResolvedValue([]);

    await repository.releaseTable(TABLE_ID, manager as any);

    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE tables'),
      [TABLE_ID],
    );
  });

  it('lista pedidos por estado', async () => {
    const { repository, dataSource } = createRepository();
    const rows = [orderRow({ order_items: [] })];
    dataSource.query.mockResolvedValue(rows);

    await expect(
      repository.findOrdersByStatus('pending', 20),
    ).resolves.toEqual(rows);
    expect(dataSource.query).toHaveBeenCalledWith(
      expect.stringContaining('WHERE o.status = $1'),
      ['pending', 20],
    );
  });

  it('actualiza una mesa por id', async () => {
    const { repository, dataSource } = createRepository();
    const row = {
      id: 1,
      number_mesa: 1,
      status: 'ocupada',
      created_at: null,
    };
    dataSource.query.mockResolvedValue([row]);

    await expect(
      repository.updateTableStatusById(1, 'ocupada'),
    ).resolves.toEqual(row);
    expect(dataSource.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE tables'),
      [1, 'ocupada'],
    );
  });
});