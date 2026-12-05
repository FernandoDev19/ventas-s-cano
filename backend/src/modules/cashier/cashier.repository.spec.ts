import { CashierRepository } from './cashier.repository.js';

const SHIFT_ID = '55555555-5555-4555-8555-555555555555';
const SALE_ID = '44444444-4444-4444-8444-444444444444';
const PRODUCT_ID = '11111111-1111-4111-8111-111111111111';

function createRepository() {
  const manager = { query: vi.fn() };
  const dataSource = {
    query: vi.fn(),
    transaction: vi.fn(async (callback: (manager: unknown) => unknown) =>
      callback(manager),
    ),
  };
  return {
    repository: new CashierRepository(dataSource as any),
    dataSource,
    manager,
  };
}

describe('CashierRepository.turnos', () => {
  it('busca el turno abierto más reciente', async () => {
    const { repository, dataSource } = createRepository();
    const row = { id: SHIFT_ID, status: 'open' };
    dataSource.query.mockResolvedValue([row]);

    await expect(repository.findOpenShift()).resolves.toEqual(row);
    expect(dataSource.query).toHaveBeenCalledWith(
      expect.stringContaining("status = 'open'"),
      [],
    );
  });

  it('lista cierres por fecha o los últimos 30', async () => {
    const { repository, dataSource } = createRepository();
    dataSource.query.mockResolvedValue([]);

    await repository.findShiftHistory(30, '2026-12-03');
    expect(dataSource.query).toHaveBeenCalledWith(
      expect.stringContaining('opening_date = $1::date'),
      ['2026-12-03', 30],
    );

    await repository.findShiftHistory(30);
    expect(dataSource.query).toHaveBeenCalledWith(
      expect.stringContaining('ORDER BY opening_date DESC'),
      [30],
    );
  });

  it('adquiere un lock advisory para crear turnos', async () => {
    const { repository, manager } = createRepository();

    await repository.lockShiftCreation(manager as any);

    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('pg_advisory_xact_lock'),
    );
  });

  it('inserta un turno abierto', async () => {
    const { repository, manager } = createRepository();
    const row = { id: 'new-shift', status: 'open' };
    manager.query.mockResolvedValue([row]);

    const result = await repository.insertShift(manager as any, {
      id: 'new-shift',
      openingDate: '2026-12-03',
      openingTime: '08:00',
      openingBalance: 100,
      notes: null,
    });

    expect(result).toEqual(row);
    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO cashier_shifts"),
      ['new-shift', '2026-12-03', '08:00', '100.00', null],
    );
  });

  it('cierra un turno con el resumen', async () => {
    const { repository, manager } = createRepository();
    const row = { id: SHIFT_ID, status: 'closed' };
    manager.query.mockResolvedValue([row]);

    const result = await repository.closeShift(SHIFT_ID, manager as any, {
      closingDate: '2026-12-03',
      closingTime: '12:00',
      expectedTotal: 145,
      actualTotal: 140,
      difference: -5,
      summary: { expectedTotal: 145 },
      notes: null,
    });

    expect(result).toEqual(row);
    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining("SET status = 'closed'"),
      [
        SHIFT_ID,
        '2026-12-03',
        '12:00',
        '145.00',
        '140.00',
        '-5.00',
        JSON.stringify({ expectedTotal: 145 }),
        null,
      ],
    );
  });
});

describe('CashierRepository.ventas', () => {
  it('lista ventas con rango de fechas día-inclusive en `to`', async () => {
    const { repository, dataSource } = createRepository();
    dataSource.query.mockResolvedValue([]);

    await repository.findSales({
      from: '2026-12-01',
      to: '2026-12-31',
      limit: 50,
      offset: 0,
    });

    const [sql, params] = dataSource.query.mock.calls[0];
    expect(sql).toContain('s.created_at >= $1::timestamptz');
    expect(sql).toContain('s.created_at < ($2::date + 1)::timestamptz');
    expect(params).toEqual(['2026-12-01', '2026-12-31', 50, 0]);
  });

  it('bloquea los productos usados en la venta', async () => {
    const { repository, manager } = createRepository();
    manager.query.mockResolvedValue([]);

    await repository.lockProductsByIds(manager as any, [PRODUCT_ID]);

    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('FOR UPDATE'),
      [[PRODUCT_ID]],
    );
  });

  it('inserta la venta con los totales formateados', async () => {
    const { repository, manager } = createRepository();
    const row = { id: SALE_ID, total: '25.00' };
    manager.query.mockResolvedValue([row]);

    const result = await repository.insertSale(manager as any, {
      id: SALE_ID,
      total: 25,
      deliveryFee: 5,
      note: null,
      isDebt: true,
      debtAmount: 25,
      debtDate: '2026-12-10',
      paymentMethod: 'fiado',
      clientId: null,
    });

    expect(result).toEqual(row);
    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO sales'),
      [
        SALE_ID,
        '25.00',
        '5.00',
        null,
        true,
        '25.00',
        '2026-12-10',
        'fiado',
        null,
      ],
    );
  });

  it('busca los ítems de una venta uniendo productos y recetas', async () => {
    const { repository, dataSource } = createRepository();
    dataSource.query.mockResolvedValue([]);

    await repository.findSaleItems(SALE_ID);

    const sql = dataSource.query.mock.calls[0][0] as string;
    expect(sql).toContain('FROM sale_products');
    expect(sql).toContain('FROM sale_recipes');
    expect(sql).toContain('UNION ALL');
  });

  it('actualiza los campos de la venta', async () => {
    const { repository, manager } = createRepository();
    const row = { id: SALE_ID, total: '30.00' };
    manager.query.mockResolvedValue([row]);

    const result = await repository.updateSale(
      SALE_ID,
      manager as any,
      { total: 30, paymentMethod: 'nequi' },
    );

    expect(result).toEqual(row);
    const [sql, params] = manager.query.mock.calls[0];
    expect(sql).toContain('UPDATE sales SET');
    expect(sql).toContain('total = $1');
    expect(sql).toContain('payment_method = $2');
    expect(params).toEqual(['30.00', 'nequi', SALE_ID]);
  });

  it('cancela la venta con el motivo', async () => {
    const { repository, manager } = createRepository();
    manager.query.mockResolvedValue([{ id: SALE_ID, status: 'cancelled' }]);

    await repository.cancelSale(SALE_ID, manager as any, 'Cliente pidió');

    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining("status = 'cancelled'"),
      [SALE_ID, 'Cliente pidió'],
    );
  });

  it('marca la venta como pagada', async () => {
    const { repository, manager } = createRepository();
    manager.query.mockResolvedValue([{ id: SALE_ID, is_debt: false }]);

    await repository.markSalePaid(SALE_ID, manager as any, 'efectivo');

    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('is_debt = false'),
      [SALE_ID, 'efectivo'],
    );
  });

  it('ajusta el stock de un producto', async () => {
    const { repository, manager } = createRepository();

    await repository.adjustProductStock(PRODUCT_ID, -2, manager as any);

    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE products SET stock = stock + $2'),
      [PRODUCT_ID, -2],
    );
  });

  it('ajusta el stock de una receta multiplicando los ingredientes', async () => {
    const { repository, manager } = createRepository();

    await repository.adjustRecipeStock(
      '22222222-2222-4222-8222-222222222222',
      2,
      -1,
      manager as any,
    );

    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('FROM recipe_ingredients ri'),
      ['22222222-2222-4222-8222-222222222222', 2, -1],
    );
  });
});

describe('CashierRepository.deliveries', () => {
  it('busca un domicilio con los datos de la venta', async () => {
    const { repository, dataSource } = createRepository();
    dataSource.query.mockResolvedValue([]);

    await repository.findDeliveryById(SALE_ID);

    const sql = dataSource.query.mock.calls[0][0] as string;
    expect(sql).toContain('FROM deliveries d');
    expect(sql).toContain('JOIN sales s');
    expect(sql).toContain('s.note AS sale_note');
  });

  it('busca la entrega activa de una venta (excluye canceladas)', async () => {
    const { repository, dataSource } = createRepository();
    dataSource.query.mockResolvedValue([]);

    await repository.findDeliveryBySaleId(SALE_ID);

    const [sql, params] = dataSource.query.mock.calls[0];
    expect(sql).toContain("d.status <> 'cancelado'");
    expect(params).toEqual([SALE_ID]);
  });

  it('lista domicilios filtrados por estado', async () => {
    const { repository, dataSource } = createRepository();
    dataSource.query.mockResolvedValue([]);

    await repository.findDeliveries({ status: 'en_camino', limit: 20, offset: 0 });

    const [sql, params] = dataSource.query.mock.calls[0];
    expect(sql).toContain('d.status = $1');
    expect(params).toEqual(['en_camino', 20, 0]);
  });

  it('inserta un domicilio en estado pendiente', async () => {
    const { repository, manager } = createRepository();
    manager.query.mockResolvedValue([{ id: 'new-delivery' }]);

    await repository.insertDelivery(manager as any, {
      id: 'new-delivery',
      saleId: SALE_ID,
      orderId: null,
      customerName: 'Cliente',
      customerPhone: '3001234567',
      address: 'Calle 1',
      neighborhood: null,
      tip: 2,
      collectMode: 'contraentrega',
      payMethod: null,
      cashGiven: null,
      notes: null,
    });

    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO deliveries"),
      [
        'new-delivery',
        SALE_ID,
        null,
        'Cliente',
        '3001234567',
        'Calle 1',
        null,
        '2.00',
        'contraentrega',
        null,
        null,
        null,
      ],
    );
  });

  it('marca un domicilio como entregado y opcionalmente liquidado', async () => {
    const { repository, manager } = createRepository();
    manager.query.mockResolvedValue([{ id: SALE_ID, status: 'entregado' }]);

    await repository.markDeliveryDelivered(SALE_ID, manager as any, true);

    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining("status = 'entregado'"),
      [SALE_ID, true],
    );
  });

  it('liquidar un domicilio lo marca como cobrado', async () => {
    const { repository, manager } = createRepository();
    manager.query.mockResolvedValue([{ id: SALE_ID, cash_settled: true }]);

    await repository.settleDelivery(SALE_ID, manager as any, 'efectivo');

    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('cash_settled = true'),
      [SALE_ID],
    );
  });

  it('cancela un domicilio pendiente o en ruta', async () => {
    const { repository, manager } = createRepository();
    manager.query.mockResolvedValue([{ id: SALE_ID, status: 'cancelado' }]);

    await repository.cancelDelivery(SALE_ID, manager as any);

    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining("status IN ('pendiente', 'en_camino')"),
      [SALE_ID],
    );
  });
});

describe('CashierRepository.movimientos y totales', () => {
  it('inserta un movimiento de caja', async () => {
    const { repository, manager } = createRepository();
    manager.query.mockResolvedValue([{ id: 'new-movement' }]);

    await repository.insertMovement(manager as any, {
      id: 'new-movement',
      shiftId: SHIFT_ID,
      type: 'entry',
      description: 'Compra',
      amount: 50,
      notes: null,
      method: 'efectivo',
    });

    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO cash_movements'),
      [
        'new-movement',
        SHIFT_ID,
        'entry',
        'Compra',
        '50.00',
        null,
        'efectivo',
      ],
    );
  });

  it('lista los movimientos en orden cronológico', async () => {
    const { repository, dataSource } = createRepository();
    dataSource.query.mockResolvedValue([]);

    await repository.findMovementsByShift(SHIFT_ID, 20, 0);

    expect(dataSource.query).toHaveBeenCalledWith(
      expect.stringContaining('ORDER BY created_at ASC, id ASC'),
      [SHIFT_ID, 20, 0],
    );
  });

  it('suma las ventas del rango separando fiado, ruta y medios de pago', async () => {
    const { repository, dataSource } = createRepository();
    dataSource.query.mockResolvedValue([
      { gross: '100', fiado: '20', route: '30', cash: '40', nequi: '10', other: '0' },
    ]);

    const result = await repository.sumSalesForRange('2026-12-03', '2026-12-04');

    expect(result).toEqual({
      gross: '100',
      fiado: '20',
      route: '30',
      cash: '40',
      nequi: '10',
      other: '0',
    });
    const [sql, params] = dataSource.query.mock.calls[0];
    expect(sql).toContain("LOWER(payment_method) = 'contraentrega'");
    expect(params).toEqual(['2026-12-03', '2026-12-04']);
  });

  it('suma los gastos del turno', async () => {
    const { repository, dataSource } = createRepository();
    dataSource.query.mockResolvedValue([{ cash: '10', nequi: '5', other: '2' }]);

    const result = await repository.sumExpensesForShift(
      SHIFT_ID,
      '2026-12-03',
      '2026-12-04',
    );

    expect(result).toEqual({ cash: '10', nequi: '5', other: '2' });
    const [sql, params] = dataSource.query.mock.calls[0];
    expect(sql).toContain('shift_id = $1');
    expect(params).toEqual([SHIFT_ID, '2026-12-03', '2026-12-04']);
  });

  it('suma los movimientos por método', async () => {
    const { repository, dataSource } = createRepository();
    dataSource.query.mockResolvedValue([{ cash: '5', nequi: '-3' }]);

    const result = await repository.sumMovementsForShift(SHIFT_ID);

    expect(result).toEqual({ cash: '5', nequi: '-3' });
    expect(dataSource.query).toHaveBeenCalledWith(
      expect.stringContaining('FROM cash_movements'),
      [SHIFT_ID],
    );
  });
});