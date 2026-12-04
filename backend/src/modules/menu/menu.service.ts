import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import type { AuthUser } from '../auth/auth-user.type.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import {
  type CashierStatus,
  type KitchenStatus,
  type UpdateOrderStatusDto,
} from './dto/update-order-status.dto.js';
import type { TableStatus } from './dto/update-table-status.dto.js';
import {
  CreateOrderResponseDto,
  OrderResponseDto,
  OrderStatusResponseDto,
  OrderUpdatedResponseDto,
  TableResponseDto,
} from './dto/order-response.dto.js';
import {
  AllowNoStockResponseDto,
  CategoryResponseDto,
  MenuItemResponseDto,
} from './dto/menu-response.dto.js';
import {
  MenuRepository,
  type MenuItemRow,
  type OrderListItemRow,
  type OrderRow,
  type OrderStatusRow,
  type TableRow,
} from './repositories/menu.repository.js';
import { TableNotFoundException, isUniqueViolation } from './errors.js';
import type { Order } from './entities/order.entity.js';

@Injectable()
export class MenuService {
  constructor(
    private readonly repository: MenuRepository,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  async getCategories(): Promise<CategoryResponseDto[]> {
    const categories = await this.repository.findCategories();
    return categories.map((category) => ({
      id: category.id,
      name: category.name,
    }));
  }

  async getItems(categoryId?: string): Promise<MenuItemResponseDto[]> {
    const items = await this.repository.findItems(categoryId ?? null);
    return items.map(toMenuItemResponse);
  }

  async getPopular(limit = 6) {
    return this.repository.findPopular(limit);
  }

  async getAllowNoStock(): Promise<AllowNoStockResponseDto> {
    return { allowNoStock: await this.repository.findAllowNoStock() };
  }

  async createOrder(dto: CreateOrderDto): Promise<CreateOrderResponseDto> {
    const orderId = dto.orderId ?? randomUUID();
    const existingOrder = await this.repository.findOrderById(orderId);
    if (existingOrder) return toCreateOrderResponse(existingOrder);

    const tableNumber = dto.tableNumber ?? null;

    if (
      tableNumber !== null &&
      !['mesa', 'comer_aqui', 'para_llevar'].includes(dto.deliveryType)
    ) {
      throw new BadRequestException(
        'La mesa solo admite pedidos para comer aquí, para llevar o mesa.',
      );
    }

    if (tableNumber === null && dto.deliveryType === 'mesa') {
      throw new BadRequestException(
        'El tipo de entrega "mesa" requiere un número de mesa.',
      );
    }

    const items = dto.items.map((item) => ({
      id: item.id,
      isRecipe: item.is_recipe,
      quantity: item.quantity,
    }));

    if (items.length === 0) {
      throw new BadRequestException(
        'El pedido debe contener al menos un producto.',
      );
    }

    const seen = new Set<string>();
    for (const item of items) {
      const key = `${item.isRecipe ? 'recipe' : 'product'}-${item.id}`;
      if (seen.has(key)) {
        throw new BadRequestException(
          'El pedido contiene productos repetidos.',
        );
      }
      seen.add(key);
    }

    const productIds = [
      ...new Set(items.filter((item) => !item.isRecipe).map((item) => item.id)),
    ];
    const recipeIds = [
      ...new Set(items.filter((item) => item.isRecipe).map((item) => item.id)),
    ];

    const [products, recipes, allowNoStock] = await Promise.all([
      this.repository.findProductsByIds(productIds),
      this.repository.findRecipesWithStockByIds(recipeIds),
      this.repository.findAllowNoStock(),
    ]);

    const productMap = new Map(
      products.map((product) => [product.id, product]),
    );
    const recipeMap = new Map(recipes.map((recipe) => [recipe.id, recipe]));

    const lines: Array<{
      productId: string | null;
      recipeId: string | null;
      quantity: number;
      price: string;
    }> = [];
    let totalCents = 0;

    for (const item of items) {
      const source = item.isRecipe
        ? recipeMap.get(item.id)
        : productMap.get(item.id);

      if (!source) {
        throw new BadRequestException(
          item.isRecipe
            ? 'Uno de los platos ya no está disponible.'
            : 'Uno de los productos ya no está disponible.',
        );
      }

      if (!allowNoStock && source.stock < item.quantity) {
        throw new BadRequestException(
          'No hay existencias suficientes para uno de los productos.',
        );
      }

      totalCents += Math.round(Number(source.price) * 100) * item.quantity;
      lines.push({
        productId: item.isRecipe ? null : item.id,
        recipeId: item.isRecipe ? item.id : null,
        quantity: item.quantity,
        price: source.price,
      });
    }

    const customerName = dto.customerName.trim();
    if (!customerName) {
      throw new BadRequestException('El nombre es obligatorio.');
    }
    const phone = dto.customerPhone?.trim() ?? '';
    const deliveryAddress = dto.deliveryAddress?.trim()
      ? dto.deliveryAddress.trim()
      : null;
    const comments = dto.comments?.trim() ? dto.comments.trim() : null;

    try {
      const order = await this.dataSource.transaction(async (manager) => {
        let clientId: string | null = null;

        if (phone && phone !== 'N/A') {
          const existingClient = await this.repository.findClientByPhone(
            manager,
            phone,
          );
          clientId = existingClient?.id
            ? existingClient.id
            : (
                await this.repository.createClient(manager, {
                  name: customerName,
                  phone,
                  notes: deliveryAddress,
                })
              ).id;
        }

        return this.repository.createOrder(manager, {
          id: orderId,
          clientId,
          tableNumber,
          customerName,
          customerPhone: phone,
          deliveryType: dto.deliveryType,
          deliveryAddress,
          comments,
          origin: dto.origin ?? (tableNumber !== null ? 'qr_cliente' : 'caja'),
          lines,
          totalPrice: (totalCents / 100).toFixed(2),
        });
      });

      return toCreateOrderResponse(order);
    } catch (error) {
      if (error instanceof TableNotFoundException) {
        throw new BadRequestException('No existe la mesa indicada.');
      }

      if (isUniqueViolation(error)) {
        const existing = await this.repository.findOrderById(orderId);
        if (existing) return toCreateOrderResponse(existing);
      }

      throw error;
    }
  }

  async getOrderStatus(id: string): Promise<OrderStatusResponseDto> {
    const status = await this.repository.findOrderStatus(id);
    if (!status) throw new NotFoundException('Pedido no encontrado.');

    return toOrderStatusResponse(status);
  }

  async getOrdersByStatus(status: string, limit = 50): Promise<OrderResponseDto[]> {
    const rows = await this.repository.findOrdersByStatus(status, limit);
    return rows.map(toOrderResponse);
  }

  async getOrderById(id: string): Promise<OrderResponseDto> {
    const row = await this.repository.findOrderByIdWithItems(id);
    if (!row) throw new NotFoundException('Pedido no encontrado.');
    return toOrderResponse(row);
  }

  async updateOrderStatus(
    id: string,
    dto: UpdateOrderStatusDto,
    user: AuthUser,
  ): Promise<OrderUpdatedResponseDto> {
    return this.dataSource.transaction(async (manager) => {
      const order = await this.repository.findOrderForUpdate(id, manager);
      if (!order) throw new NotFoundException('Pedido no encontrado.');

      if (dto.cashierStatus !== undefined && user.role === 'kitchen') {
        throw new ForbiddenException(
          'La cocina no puede actualizar el estado de caja.',
        );
      }

      if (order.status === dto.status) {
        if (dto.kitchenStatus === undefined && dto.cashierStatus === undefined) {
          return toOrderUpdatedResponse(order);
        }

        const updated = await this.repository.updateOrderStatus(
          id,
          dto.status,
          dto.kitchenStatus ?? null,
          dto.cashierStatus ?? null,
          manager,
        );
        return toOrderUpdatedResponse(updated);
      }

      this.assertStatusTransition(order.status, dto.status, user.role);

      const updated = await this.repository.updateOrderStatus(
        id,
        dto.status,
        dto.kitchenStatus ?? null,
        dto.cashierStatus ?? null,
        manager,
      );

      if (
        (dto.status === 'delivered' || dto.status === 'cancelled') &&
        order.table_id !== null
      ) {
        await this.repository.releaseTable(order.table_id, manager);
      }

      return toOrderUpdatedResponse(updated);
    });
  }

  async updateKitchenStatus(
    id: string,
    kitchenStatus: KitchenStatus,
  ): Promise<OrderUpdatedResponseDto> {
    return this.dataSource.transaction(async (manager) => {
      const order = await this.repository.findOrderForUpdate(id, manager);
      if (!order) throw new NotFoundException('Pedido no encontrado.');

      const updated = await this.repository.updateOrderStatus(
        id,
        order.status,
        kitchenStatus,
        null,
        manager,
      );
      return toOrderUpdatedResponse(updated);
    });
  }

  async updateCashierStatus(
    id: string,
    cashierStatus: CashierStatus,
    user: AuthUser,
  ): Promise<OrderUpdatedResponseDto> {
    if (user.role === 'kitchen') {
      throw new ForbiddenException(
        'La cocina no puede actualizar el estado de caja.',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const order = await this.repository.findOrderForUpdate(id, manager);
      if (!order) throw new NotFoundException('Pedido no encontrado.');

      const updated = await this.repository.updateOrderStatus(
        id,
        order.status,
        null,
        cashierStatus,
        manager,
      );
      return toOrderUpdatedResponse(updated);
    });
  }

  async getTables(): Promise<TableResponseDto[]> {
    const rows = await this.repository.findTables();
    return rows.map(toTableResponse);
  }

  async updateTableStatusById(
    id: number,
    status: TableStatus,
  ): Promise<TableResponseDto> {
    const row = await this.repository.updateTableStatusById(id, status);
    if (!row) throw new NotFoundException('Mesa no encontrada.');
    return toTableResponse(row);
  }

  async requestTableService(
    number: number,
    status: 'por_cobrar' | 'esperando_cuenta',
  ): Promise<{ success: true }> {
    const updated = await this.repository.updateTableStatus(number, status);
    if (!updated) {
      throw new BadRequestException('No existe la mesa indicada.');
    }

    return { success: true };
  }

  private assertStatusTransition(
    current: string,
    next: string,
    role: AuthUser['role'],
  ): void {
    if (current === next) return;

    const allowed: Record<string, string[]> = {
      pending: ['accepted', 'cancelled'],
      accepted: ['preparing', 'cancelled'],
      preparing: ['ready', 'cancelled'],
      ready: ['delivered', 'cancelled'],
      delivered: [],
      cancelled: [],
    };

    if (!(allowed[current] ?? []).includes(next)) {
      throw new ConflictException(
        `No se puede cambiar el pedido de ${current} a ${next}.`,
      );
    }

    if (next === 'accepted' && role === 'kitchen') {
      throw new ForbiddenException('La cocina no puede aceptar pedidos.');
    }

    if (next === 'delivered' && role === 'kitchen') {
      throw new ForbiddenException(
        'La cocina no puede marcar pedidos como entregados.',
      );
    }

    if (next === 'cancelled') {
      const canCancel =
        role === 'admin' ||
        role === 'cashier' ||
        (role === 'kitchen' && (current === 'pending' || current === 'accepted'));

      if (!canCancel) {
        throw new ForbiddenException(
          'No tienes permiso para rechazar este pedido.',
        );
      }
    }
  }
}

function toMenuItemResponse(item: MenuItemRow): MenuItemResponseDto {
  return {
    id: item.id,
    name: item.name,
    description: item.description ?? undefined,
    image_url: item.image_url ?? undefined,
    price: Number(item.price),
    stock: item.stock,
    category_id: item.category_id,
    is_recipe: item.is_recipe,
  };
}

function toCreateOrderResponse(order: Order): CreateOrderResponseDto {
  return {
    orderId: order.id,
    orderNumber: Number(order.orderNumber),
    totalPrice: Number(order.totalPrice),
  };
}

function toOrderStatusResponse(row: OrderStatusRow): OrderStatusResponseDto {
  return {
    orderNumber: Number(row.order_number),
    status: row.status,
    cashierStatus: row.cashier_status,
    deliveryType: row.delivery_type,
    totalPrice: Number(row.total_price),
    createdAt: row.created_at,
  };
}

function toOrderResponse(row: OrderListItemRow): OrderResponseDto {
  return {
    orderId: row.id,
    orderNumber: row.order_number ? Number(row.order_number) : null,
    clientId: row.client_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    deliveryType: row.delivery_type,
    deliveryAddress: row.delivery_address,
    comments: row.comments,
    totalPrice: Number(row.total_price),
    status: row.status,
    kitchenStatus: row.kitchen_status,
    cashierStatus: row.cashier_status,
    createdAt: row.created_at,
    tableId: row.table_id,
    origin: row.origin,
    items: (row.order_items ?? []).map((item) => ({
      id: item.id,
      productId: item.product_id,
      recipeId: item.recipe_id,
      quantity: item.quantity,
      priceAtTime: Number(item.price_at_time),
      productName: item.products?.name ?? null,
      recipeName: item.recipes?.name ?? null,
    })),
  };
}

function toOrderUpdatedResponse(row: OrderRow): OrderUpdatedResponseDto {
  return {
    orderId: row.id,
    orderNumber: row.order_number ? Number(row.order_number) : 0,
    status: row.status,
    kitchenStatus: row.kitchen_status,
    cashierStatus: row.cashier_status,
    deliveryType: row.delivery_type,
    totalPrice: Number(row.total_price),
    createdAt: row.created_at,
  };
}

function toTableResponse(row: TableRow): TableResponseDto {
  return {
    id: row.id,
    numberMesa: row.number_mesa,
    status: row.status,
    createdAt: row.created_at,
  };
}
