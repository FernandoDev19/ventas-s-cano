import { Test, TestingModule } from '@nestjs/testing';
import { MenuService } from './menu.service.js';
import { MenuRepository } from './repositories/menu.repository.js';
import { TableNotFoundException } from './errors.js';
import type { CreateOrderDto } from './dto/create-order.dto.js';
import { getDataSourceToken } from '@nestjs/typeorm';

const PRODUCT_ID = '11111111-1111-4111-8111-111111111111';
const RECIPE_ID = '22222222-2222-4222-8222-222222222222';
const ORDER_ID = '33333333-3333-4333-8333-333333333333';

function makeDto(overrides: Partial<CreateOrderDto> = {}): CreateOrderDto {
  return {
    orderId: ORDER_ID,
    customerName: 'Cliente Web',
    customerPhone: '3001234567',
    deliveryType: 'domicilio',
    deliveryAddress: 'Cra 43 # 70-10',
    comments: null,
    items: [
      { id: PRODUCT_ID, is_recipe: false, quantity: 2 },
      { id: RECIPE_ID, is_recipe: true, quantity: 1 },
    ],
    ...overrides,
  } as CreateOrderDto;
}

describe('MenuService.createOrder', () => {
  let service: MenuService;
  let repository: {
    findOrderById: ReturnType<typeof vi.fn>;
    findProductsByIds: ReturnType<typeof vi.fn>;
    findRecipesWithStockByIds: ReturnType<typeof vi.fn>;
    findAllowNoStock: ReturnType<typeof vi.fn>;
    findClientByPhone: ReturnType<typeof vi.fn>;
    createClient: ReturnType<typeof vi.fn>;
    createOrder: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    repository = {
      findOrderById: vi.fn().mockResolvedValue(null),
      findProductsByIds: vi
        .fn()
        .mockResolvedValue([{ id: PRODUCT_ID, price: '10.00', stock: 5 }]),
      findRecipesWithStockByIds: vi
        .fn()
        .mockResolvedValue([{ id: RECIPE_ID, price: '20.00', stock: 2 }]),
      findAllowNoStock: vi.fn().mockResolvedValue(false),
      findClientByPhone: vi.fn().mockResolvedValue(null),
      createClient: vi
        .fn()
        .mockResolvedValue({ id: '44444444-4444-4444-8444-444444444444' }),
      createOrder: vi.fn().mockImplementation(async (_manager, input) => ({
        id: input.id,
        orderNumber: '1',
        totalPrice: input.totalPrice,
      })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MenuService,
        { provide: MenuRepository, useValue: repository },
        {
          provide: getDataSourceToken(),
          useValue: {
            transaction: vi.fn(
              async (callback: (manager: unknown) => unknown) => callback({}),
            ),
          },
        },
      ],
    }).compile();

    service = module.get(MenuService);
  });

  it('creates the order with the current prices and total', async () => {
    const result = await service.createOrder(makeDto());

    expect(result).toEqual({
      orderId: ORDER_ID,
      orderNumber: 1,
      totalPrice: 40,
    });

    expect(repository.createOrder).toHaveBeenCalledTimes(1);
    const input = repository.createOrder.mock.calls[0][1];

    expect(input).toMatchObject({
      id: ORDER_ID,
      origin: 'caja',
      tableNumber: null,
      totalPrice: '40.00',
      customerName: 'Cliente Web',
      customerPhone: '3001234567',
      deliveryType: 'domicilio',
      deliveryAddress: 'Cra 43 # 70-10',
    });
    expect(input.lines).toEqual([
      {
        productId: PRODUCT_ID,
        recipeId: null,
        quantity: 2,
        price: '10.00',
      },
      {
        productId: null,
        recipeId: RECIPE_ID,
        quantity: 1,
        price: '20.00',
      },
    ]);
  });

  it('usa el origen explícito para pedidos de staff', async () => {
    const dto = makeDto({
      origin: 'caja',
      deliveryType: 'mesa',
      tableNumber: 5,
      items: [{ id: PRODUCT_ID, is_recipe: false, quantity: 1 }],
    });

    await service.createOrder(dto);

    expect(repository.createOrder.mock.calls[0][1].origin).toBe('caja');
  });

  it('rejects an item when there is not enough stock', async () => {
    repository.findProductsByIds.mockResolvedValueOnce([
      { id: PRODUCT_ID, price: '10.00', stock: 1 },
    ]);

    await expect(service.createOrder(makeDto())).rejects.toThrow(
      'No hay existencias suficientes para uno de los productos.',
    );
    expect(repository.createOrder).not.toHaveBeenCalled();
  });

  it('rejects duplicate products in the same order', async () => {
    const dto = makeDto({
      items: [
        { id: PRODUCT_ID, is_recipe: false, quantity: 1 },
        { id: PRODUCT_ID, is_recipe: false, quantity: 1 },
      ],
    });

    await expect(service.createOrder(dto)).rejects.toThrow(
      'El pedido contiene productos repetidos.',
    );
    expect(repository.createOrder).not.toHaveBeenCalled();
  });

  it('returns the existing order when the id is reused', async () => {
    repository.findOrderById.mockResolvedValueOnce({
      id: ORDER_ID,
      orderNumber: '7',
      totalPrice: '25.00',
    });

    await expect(service.createOrder(makeDto())).resolves.toEqual({
      orderId: ORDER_ID,
      orderNumber: 7,
      totalPrice: 25,
    });
    expect(repository.createOrder).not.toHaveBeenCalled();
  });

  it('rejects a table that does not exist', async () => {
    repository.createOrder.mockRejectedValueOnce(
      new TableNotFoundException(12),
    );

    const dto = makeDto({
      deliveryType: 'mesa',
      tableNumber: 12,
      items: [{ id: PRODUCT_ID, is_recipe: false, quantity: 1 }],
    });

    await expect(service.createOrder(dto)).rejects.toThrow(
      'No existe la mesa indicada.',
    );
  });
});
