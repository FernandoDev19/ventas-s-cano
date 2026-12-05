import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import type { DataSource, EntityManager } from 'typeorm';
import type {
  CashMovementResponse,
  CashierShiftResponse,
  CollectMode,
  DeliveryResponse,
  DeliveryStatus,
  MovementMethod,
  MovementType,
  SaleItemResponse,
  SaleResponse,
  ShiftTotals,
  ShiftStatus,
} from './cashier.types.js';
import { CashierRepository } from './cashier.repository.js';
import type {
  CashMovementRow,
  DeliveryRow,
  IngredientRow,
  SaleItemRow,
  SaleWithItemsRow,
  ShiftRow,
} from './cashier.repository.js';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import { UpdateSaleDto } from './dto/update-sale.dto.js';
import { CancelSaleDto } from './dto/cancel-sale.dto.js';
import { PaySaleDto } from './dto/pay-sale.dto.js';
import { CreateDeliveryDto } from './dto/create-delivery.dto.js';
import { ListDeliveriesQueryDto } from './dto/list-deliveries-query.dto.js';
import { DispatchDeliveryDto } from './dto/dispatch-delivery.dto.js';
import { DeliveredDeliveryDto } from './dto/delivered-delivery.dto.js';
import { SettleDeliveryDto } from './dto/settle-delivery.dto.js';
import { CancelDeliveryDto } from './dto/cancel-delivery.dto.js';
import { OpenShiftDto } from './dto/open-shift.dto.js';
import { CloseShiftDto } from './dto/close-shift.dto.js';
import { CreateMovementDto } from './dto/create-movement.dto.js';
import { ListMovementsQueryDto } from './dto/list-movements-query.dto.js';
import { ListSalesQueryDto } from './dto/list-sales-query.dto.js';
import type { SaleItemDto } from './dto/create-sale.dto.js';

type ResolvedItem = {
  type: 'product' | 'recipe';
  productId: string | null;
  recipeId: string | null;
  name: string;
  quantity: number;
  price: number;
  cost: number;
};

const pad = (n: number) => String(n).padStart(2, '0');
const localDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

const shiftStartISO = (shift: ShiftRow): string => {
  const [y, m, d] = shift.opening_date.split('-').map(Number);
  const [hh, mm] = shift.opening_time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0).toISOString();
};

const shiftEndISO = (shift: ShiftRow): string => {
  if (shift.status !== 'closed' || !shift.closing_date || !shift.closing_time) {
    return new Date().toISOString();
  }
  const [y, m, d] = shift.closing_date.split('-').map(Number);
  const [hh, mm] = shift.closing_time.split(':').map(Number);
  // Incluye el minuto de cierre, igual que el cálculo local.
  return new Date(y, m - 1, d, hh, mm, 0, 59).toISOString();
};

const formatDateOnly = (value: string | null): string | null => {
  if (!value) return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  return match ? match[1] : new Date(value).toISOString().split('T')[0];
};

const isUniqueViolation = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  (error as { code?: string }).code === '23505';

const toSaleItemResponse = (item: SaleItemRow): SaleItemResponse => ({
  id: item.id,
  type: item.type,
  productId: item.product_id,
  recipeId: item.recipe_id,
  name: item.name,
  quantity: item.quantity,
  price: Number(item.price),
  cost: Number(item.cost),
});

const toSaleResponse = (row: SaleWithItemsRow): SaleResponse => ({
  id: row.id,
  total: Number(row.total),
  deliveryFee: Number(row.delivery_fee),
  note: row.note,
  isDebt: Boolean(row.is_debt),
  debtAmount: Number(row.debt_amount ?? 0),
  debtDate: formatDateOnly(row.debt_date),
  paymentMethod: row.payment_method,
  clientId: row.client_id,
  client: row.client_id
    ? {
        id: row.client_id,
        name: row.client_name ?? '',
        phone: row.client_phone ?? null,
      }
    : null,
  status: row.status,
  cancelReason: row.cancel_reason,
  editReason: row.edit_reason,
  createdAt: new Date(row.created_at).toISOString(),
  updatedAt: new Date(row.updated_at).toISOString(),
  items: row.items.map(toSaleItemResponse),
});

const toDeliveryResponse = (row: DeliveryRow): DeliveryResponse => ({
  id: row.id,
  saleId: row.sale_id,
  orderId: row.order_id,
  customerName: row.customer_name,
  customerPhone: row.customer_phone,
  address: row.address,
  neighborhood: row.neighborhood,
  status: row.status as DeliveryStatus,
  courier: row.courier,
  tip: Number(row.tip),
  collectMode: row.collect_mode as CollectMode,
  payMethod: row.pay_method,
  cashGiven: row.cash_given === null ? null : Number(row.cash_given),
  dispatchedAt: row.dispatched_at
    ? new Date(row.dispatched_at).toISOString()
    : null,
  deliveredAt: row.delivered_at
    ? new Date(row.delivered_at).toISOString()
    : null,
  cashSettled: Boolean(row.cash_settled),
  notes: row.notes,
  createdAt: new Date(row.created_at).toISOString(),
  total: Number(row.total),
  deliveryFee: Number(row.delivery_fee),
  isDebt: Boolean(row.is_debt),
  saleNote: row.sale_note,
});

const toMovementResponse = (row: CashMovementRow): CashMovementResponse => ({
  id: row.id,
  shiftId: row.shift_id,
  type: row.type as MovementType,
  description: row.description,
  amount: Number(row.amount),
  createdAt: new Date(row.created_at).toISOString(),
  notes: row.notes,
  method: row.method as MovementMethod,
});

const toShiftResponse = (
  row: ShiftRow,
  totals?: ShiftTotals,
  replayed = false,
): CashierShiftResponse => ({
  id: row.id,
  openingDate: row.opening_date,
  openingTime: row.opening_time,
  openingBalance: Number(row.opening_balance),
  closingDate: row.closing_date,
  closingTime: row.closing_time,
  expectedTotal:
    row.expected_total === null ? null : Number(row.expected_total),
  actualTotal: row.actual_total === null ? null : Number(row.actual_total),
  difference: row.difference === null ? null : Number(row.difference),
  status: row.status as ShiftStatus,
  notes: row.notes,
  summary: row.summary,
  createdAt: new Date(row.created_at).toISOString(),
  updatedAt: new Date(row.updated_at).toISOString(),
  totals,
  replayed: replayed || undefined,
});

const subtotalOf = (items: SaleItemRow[]): number =>
  items.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0,
  );

@Injectable()
export class CashierService {
  constructor(
    private readonly repository: CashierRepository,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  // ─── Ventas ───────────────────────────────────────────────────────────

  async createSale(dto: CreateSaleDto): Promise<SaleResponse> {
    if (dto.items.length === 0) {
      throw new BadRequestException('La venta debe contener al menos un ítem.');
    }

    this.assertNoDuplicateItems(dto.items);

    if (dto.saleId) {
      const existing = await this.repository.findSaleByIdWithItems(dto.saleId);
      if (existing) return toSaleResponse(existing);
    }

    try {
      return await this.dataSource.transaction(async (manager) => {
        const shift = await this.repository.findOpenShiftForUpdate(manager);
        if (!shift) throw new ConflictException('Abre caja primero.');

        const resolved = await this.resolveItems(manager, dto.items);
        const deliveryFee = dto.deliveryFee ?? 0;
        const total = resolved.total + deliveryFee;

        if (dto.total !== undefined && Math.abs(total - dto.total) > 0.01) {
          throw new BadRequestException(
            'El total no coincide con el precio de los ítems.',
          );
        }

        const isDebt = dto.isDebt ?? false;
        const debtAmount = isDebt
          ? (dto.debtAmount ?? total)
          : 0;

        if (total <= 0) {
          throw new BadRequestException('El total de la venta debe ser mayor a cero.');
        }
        if (debtAmount > total) {
          throw new BadRequestException(
            'El monto fiado no puede ser mayor al total.',
          );
        }

        const sale = await this.repository.insertSale(manager, {
          id: dto.saleId ?? randomUUID(),
          total,
          deliveryFee,
          note: dto.note?.trim() || null,
          isDebt,
          debtAmount,
          debtDate: dto.debtDate ?? null,
          paymentMethod: dto.paymentMethod?.trim() || 'cash',
          clientId: dto.clientId ?? null,
        });

        await this.insertItems(manager, sale.id, resolved.items);
        await this.deductItems(manager, resolved.items);

        const saved = await this.repository.findSaleByIdWithItems(sale.id);
        if (!saved) throw new NotFoundException('Venta no encontrada.');
        return toSaleResponse(saved);
      });
    } catch (error) {
      if (isUniqueViolation(error) && dto.saleId) {
        const existing =
          await this.repository.findSaleByIdWithItems(dto.saleId);
        if (existing) return toSaleResponse(existing);
      }
      throw error;
    }
  }

  async getSales(query: ListSalesQueryDto): Promise<SaleResponse[]> {
    const rows = await this.repository.findSales({
      from: query.from,
      to: query.to,
      status: query.status,
      limit: query.limit ?? 50,
      offset: query.offset ?? 0,
    });
    return rows.map(toSaleResponse);
  }

  async getSale(id: string): Promise<SaleResponse> {
    const sale = await this.repository.findSaleByIdWithItems(id);
    if (!sale) throw new NotFoundException('Venta no encontrada.');
    return toSaleResponse(sale);
  }

  async updateSale(id: string, dto: UpdateSaleDto): Promise<SaleResponse> {
    return this.dataSource.transaction(async (manager) => {
      const sale = await this.repository.findSaleForUpdate(id, manager);
      if (!sale) throw new NotFoundException('Venta no encontrada.');
      if (sale.status === 'cancelled') {
        throw new ConflictException('No se puede editar una venta cancelada.');
      }

      const hasChanges =
        dto.items !== undefined ||
        dto.deliveryFee !== undefined ||
        dto.total !== undefined ||
        dto.paymentMethod !== undefined ||
        dto.note !== undefined ||
        dto.isDebt !== undefined ||
        dto.debtAmount !== undefined ||
        dto.debtDate !== undefined ||
        dto.clientId !== undefined ||
        dto.editReason !== undefined;

      if (!hasChanges) {
        throw new BadRequestException(
          'No se enviaron campos para actualizar.',
        );
      }

      const current = await this.repository.findSaleByIdWithItems(id);
      if (!current) throw new NotFoundException('Venta no encontrada.');

      const currentDeliveryFee = Number(current.delivery_fee);
      const currentSubtotal = subtotalOf(current.items);

      let subtotal = currentSubtotal;
      let deliveryFee = currentDeliveryFee;

      if (dto.items !== undefined) {
        this.assertNoDuplicateItems(dto.items);
        const oldItems = await this.repository.findSaleItems(id);
        await this.restoreItems(manager, oldItems);

        const resolved = await this.resolveItems(manager, dto.items);
        subtotal = resolved.total;
        deliveryFee = dto.deliveryFee ?? currentDeliveryFee;

        await this.repository.softDeleteSaleItems(id, manager);
        await this.insertItems(manager, id, resolved.items);
        await this.deductItems(manager, resolved.items);
      } else if (dto.deliveryFee !== undefined) {
        deliveryFee = dto.deliveryFee;
      }

      const computedTotal = subtotal + deliveryFee;
      if (computedTotal <= 0) {
        throw new BadRequestException(
          'El total de la venta debe ser mayor a cero.',
        );
      }
      if (dto.total !== undefined && Math.abs(computedTotal - dto.total) > 0.01) {
        throw new BadRequestException(
          'El total no coincide con el precio de los ítems.',
        );
      }

      const wasDebt = Number(sale.is_debt) === 1;
      const isDebt = dto.isDebt ?? wasDebt;
      const debtAmount =
        dto.debtAmount !== undefined
          ? dto.debtAmount
          : isDebt
            ? computedTotal
            : 0;

      if (debtAmount > computedTotal) {
        throw new BadRequestException(
          'El monto fiado no puede ser mayor al total.',
        );
      }

      await this.repository.updateSale(id, manager, {
        total: computedTotal,
        deliveryFee,
        note: dto.note !== undefined ? dto.note.trim() || null : sale.note,
        paymentMethod:
          dto.paymentMethod?.trim() || sale.payment_method || 'cash',
        isDebt,
        debtAmount,
        debtDate:
          dto.debtDate !== undefined ? dto.debtDate : sale.debt_date,
        clientId:
          dto.clientId !== undefined ? dto.clientId : sale.client_id,
        editReason: dto.editReason !== undefined ? dto.editReason : null,
      });

      const saved = await this.repository.findSaleByIdWithItems(id);
      if (!saved) throw new NotFoundException('Venta no encontrada.');
      return toSaleResponse(saved);
    });
  }

  async cancelSale(id: string, dto: CancelSaleDto): Promise<SaleResponse> {
    return this.dataSource.transaction(async (manager) => {
      const sale = await this.repository.findSaleForUpdate(id, manager);
      if (!sale) throw new NotFoundException('Venta no encontrada.');
      if (sale.status === 'cancelled') {
        throw new ConflictException('La venta ya está cancelada.');
      }

      const items = await this.repository.findSaleItems(id);
      await this.restoreItems(manager, items);
      await this.repository.softDeleteSaleItems(id, manager);
      await this.repository.cancelSale(
        id,
        manager,
        dto.reason?.trim() || 'Cancelada',
      );

      const saved = await this.repository.findSaleByIdWithItems(id);
      if (!saved) throw new NotFoundException('Venta no encontrada.');
      return toSaleResponse(saved);
    });
  }

  async paySale(id: string, dto: PaySaleDto): Promise<SaleResponse> {
    return this.dataSource.transaction(async (manager) => {
      const sale = await this.repository.findSaleForUpdate(id, manager);
      if (!sale) throw new NotFoundException('Venta no encontrada.');
      if (sale.status === 'cancelled') {
        throw new ConflictException('No se puede cobrar una venta cancelada.');
      }

      const debtAmount = Number(sale.debt_amount ?? 0);
      if (!Number(sale.is_debt) && debtAmount <= 0) {
        throw new ConflictException('La venta no tiene saldo de fiado.');
      }

      const shift = await this.repository.findOpenShiftForUpdate(manager);
      if (!shift) throw new ConflictException('Abre caja primero.');

      await this.repository.markSalePaid(id, manager, dto.paymentMethod);

      if (debtAmount > 0) {
        const method: MovementMethod =
          dto.paymentMethod === 'nequi' ? 'nequi' : 'efectivo';
        const label =
          sale.payment_method === 'contraentrega'
            ? 'contraentrega'
            : 'fiado';
        await this.repository.insertMovement(manager, {
          id: randomUUID(),
          shiftId: shift.id,
          type: 'entry',
          description: `Cobro ${label} #${id.slice(0, 8)}`,
          amount: debtAmount,
          notes: null,
          method,
        });
      }

      const saved = await this.repository.findSaleByIdWithItems(id);
      if (!saved) throw new NotFoundException('Venta no encontrada.');
      return toSaleResponse(saved);
    });
  }

  // ─── Deliveries ───────────────────────────────────────────────────────

  async createDelivery(dto: CreateDeliveryDto): Promise<DeliveryResponse> {
    if (dto.id) {
      const existing = await this.repository.findDeliveryById(dto.id);
      if (existing) return toDeliveryResponse(existing);
    } else {
      const existingBySale =
        await this.repository.findDeliveryBySaleId(dto.saleId);
      if (existingBySale) return toDeliveryResponse(existingBySale);
    }

    try {
      return await this.dataSource.transaction(async (manager) => {
        const sale = await this.repository.findSaleById(dto.saleId);
        if (!sale) throw new NotFoundException('Venta no encontrada.');
        if (sale.status === 'cancelled') {
          throw new ConflictException(
            'No se puede crear un domicilio para una venta cancelada.',
          );
        }

        const existingBySale =
          await this.repository.findDeliveryBySaleId(dto.saleId);
        if (existingBySale) return toDeliveryResponse(existingBySale);

        const delivery = await this.repository.insertDelivery(manager, {
          id: dto.id ?? randomUUID(),
          saleId: dto.saleId,
          orderId: dto.orderId ?? null,
          customerName: dto.customerName.trim(),
          customerPhone: dto.customerPhone?.trim() ?? '',
          address: dto.address.trim(),
          neighborhood: dto.neighborhood?.trim() || null,
          tip: dto.tip ?? 0,
          collectMode: dto.collectMode,
          payMethod: dto.payMethod?.trim() || null,
          cashGiven: dto.cashGiven ?? null,
          notes: dto.notes?.trim() || null,
        });

        const saved = await this.repository.findDeliveryById(delivery.id);
        if (!saved) throw new NotFoundException('Domicilio no encontrado.');
        return toDeliveryResponse(saved);
      });
    } catch (error) {
      if (isUniqueViolation(error) && dto.id) {
        const existing = await this.repository.findDeliveryById(dto.id);
        if (existing) return toDeliveryResponse(existing);
      }
      throw error;
    }
  }

  async getDeliveries(
    query: ListDeliveriesQueryDto,
  ): Promise<DeliveryResponse[]> {
    const rows = await this.repository.findDeliveries({
      status: query.status,
      limit: query.limit ?? 50,
      offset: query.offset ?? 0,
    });
    return rows.map(toDeliveryResponse);
  }

  async getDelivery(id: string): Promise<DeliveryResponse> {
    const delivery = await this.repository.findDeliveryById(id);
    if (!delivery) throw new NotFoundException('Domicilio no encontrado.');
    return toDeliveryResponse(delivery);
  }

  async dispatchDelivery(
    id: string,
    dto: DispatchDeliveryDto,
  ): Promise<DeliveryResponse> {
    return this.dataSource.transaction(async (manager) => {
      const delivery = await this.repository.findDeliveryForUpdate(id, manager);
      if (!delivery) throw new NotFoundException('Domicilio no encontrado.');
      if (delivery.status !== 'pendiente') {
        throw new ConflictException(
          'Solo se pueden despachar domicilios pendientes.',
        );
      }

      await this.repository.dispatchDelivery(
        id,
        manager,
        dto.courier.trim(),
      );

      const saved = await this.repository.findDeliveryById(id);
      if (!saved) throw new NotFoundException('Domicilio no encontrado.');
      return toDeliveryResponse(saved);
    });
  }

  async markDeliveryDelivered(
    id: string,
    dto: DeliveredDeliveryDto,
  ): Promise<DeliveryResponse> {
    return this.dataSource.transaction(async (manager) => {
      const delivery = await this.repository.findDeliveryForUpdate(id, manager);
      if (!delivery) throw new NotFoundException('Domicilio no encontrado.');
      if (delivery.status !== 'en_camino') {
        throw new ConflictException(
          'Solo se pueden marcar como entregados los domicilios en ruta.',
        );
      }

      const settle = dto.settleMethod !== undefined && dto.settleMethod !== null;
      await this.repository.markDeliveryDelivered(id, manager, settle);

      if (settle) {
        if (delivery.collect_mode === 'contraentrega') {
          await this.collectFiadoSale(
            delivery.sale_id,
            dto.settleMethod as MovementMethod,
            manager,
          );
        }
        await this.repository.settleDelivery(id, manager, dto.settleMethod!);
      }

      const saved = await this.repository.findDeliveryById(id);
      if (!saved) throw new NotFoundException('Domicilio no encontrado.');
      return toDeliveryResponse(saved);
    });
  }

  async settleDelivery(
    id: string,
    dto: SettleDeliveryDto,
  ): Promise<DeliveryResponse> {
    return this.dataSource.transaction(async (manager) => {
      const delivery = await this.repository.findDeliveryForUpdate(id, manager);
      if (!delivery) throw new NotFoundException('Domicilio no encontrado.');
      if (delivery.status !== 'entregado' || delivery.cash_settled) {
        throw new ConflictException(
          'El domicilio no tiene un cobro pendiente de liquidación.',
        );
      }
      if (delivery.collect_mode !== 'contraentrega') {
        throw new ConflictException(
          'Solo los domicilios contraentrega pueden liquidarse así.',
        );
      }

      await this.collectFiadoSale(
        delivery.sale_id,
        dto.method,
        manager,
      );
      await this.repository.settleDelivery(id, manager, dto.method);

      const saved = await this.repository.findDeliveryById(id);
      if (!saved) throw new NotFoundException('Domicilio no encontrado.');
      return toDeliveryResponse(saved);
    });
  }

  async cancelDelivery(
    id: string,
    dto: CancelDeliveryDto,
  ): Promise<DeliveryResponse> {
    return this.dataSource.transaction(async (manager) => {
      const delivery = await this.repository.findDeliveryForUpdate(id, manager);
      if (!delivery) throw new NotFoundException('Domicilio no encontrado.');
      if (delivery.status === 'cancelado') {
        throw new ConflictException('El domicilio ya está cancelado.');
      }
      if (delivery.status === 'entregado') {
        throw new ConflictException(
          'No se puede cancelar un domicilio entregado.',
        );
      }

      const sale = await this.repository.findSaleForUpdate(
        delivery.sale_id,
        manager,
      );
      if (sale && sale.status !== 'cancelled') {
        const items = await this.repository.findSaleItems(delivery.sale_id);
        await this.restoreItems(manager, items);
        await this.repository.softDeleteSaleItems(delivery.sale_id, manager);
        await this.repository.cancelSale(
          delivery.sale_id,
          manager,
          dto.reason,
        );
      }

      if (delivery.order_id) {
        await manager.query(
          `UPDATE orders
           SET status = 'cancelled', cashier_status = 'rejected'
           WHERE id = $1 AND status NOT IN ('delivered', 'cancelled')`,
          [delivery.order_id],
        );
      }

      await this.repository.cancelDelivery(id, manager);

      const saved = await this.repository.findDeliveryById(id);
      if (!saved) throw new NotFoundException('Domicilio no encontrado.');
      return toDeliveryResponse(saved);
    });
  }

  // ─── Turnos de caja ───────────────────────────────────────────────────

  async openShift(dto: OpenShiftDto): Promise<CashierShiftResponse> {
    return this.dataSource.transaction(async (manager) => {
      await this.repository.lockShiftCreation(manager);
      const existing = await this.repository.findOpenShiftForUpdate(manager);
      if (existing) {
        if (dto.id && existing.id === dto.id) {
          return toShiftResponse(
            existing,
            await this.calculateShiftTotals(existing),
            true,
          );
        }
        throw new ConflictException('Ya existe un turno abierto.');
      }

      if (dto.id) {
        const existingById = await this.repository.findShiftById(dto.id);
        if (existingById) {
          throw new ConflictException('Ya existe un turno con ese ID.');
        }
      }

      const now = new Date();
      const shift = await this.repository.insertShift(manager, {
        id: dto.id ?? randomUUID(),
        openingDate: localDate(now),
        openingTime: localTime(now),
        openingBalance: dto.openingBalance,
        notes: dto.notes?.trim() || null,
      });

      return toShiftResponse(
        shift,
        await this.calculateShiftTotals(shift),
      );
    });
  }

  async getCurrentShift(): Promise<CashierShiftResponse | null> {
    const shift = await this.repository.findOpenShift();
    if (!shift) return null;
    return toShiftResponse(shift, await this.calculateShiftTotals(shift));
  }

  async getShiftHistory(
    limit = 30,
    date?: string | null,
  ): Promise<CashierShiftResponse[]> {
    const rows = await this.repository.findShiftHistory(limit, date);
    return rows.map((row) => toShiftResponse(row));
  }

  async getShift(id: string): Promise<CashierShiftResponse> {
    const shift = await this.repository.findShiftById(id);
    if (!shift) throw new NotFoundException('Turno no encontrado.');
    return toShiftResponse(shift, await this.calculateShiftTotals(shift));
  }

  async closeShift(
    id: string,
    dto: CloseShiftDto,
  ): Promise<CashierShiftResponse> {
    return this.dataSource.transaction(async (manager) => {
      const shift = await this.repository.findShiftForUpdate(id, manager);
      if (!shift) throw new NotFoundException('Turno no encontrado.');

      if (shift.status === 'closed') {
        const saved = await this.repository.findShiftById(id);
        if (!saved) throw new NotFoundException('Turno no encontrado.');
        return toShiftResponse(saved, undefined, true);
      }

      const totals = await this.calculateShiftTotals(shift);
      const now = new Date();
      const closingDate = localDate(now);
      const closingTime = localTime(now);

      const counted =
        dto.actual.cash +
        dto.actual.nequi +
        (totals.otherSales - totals.otherExpenses) +
        totals.inRoute;
      const difference = counted - totals.expectedTotal;
      const dCash = dto.actual.cash - totals.expectedCash;
      const dNequi = dto.actual.nequi - totals.expectedNequi;

      const summary = {
        ...totals,
        movements: undefined,
        actual: dto.actual,
        dCash,
        dNequi,
      };

      const updated = await this.repository.closeShift(id, manager, {
        closingDate,
        closingTime,
        expectedTotal: totals.expectedTotal,
        actualTotal: counted,
        difference,
        summary,
        notes: dto.notes?.trim() || null,
      });

      return toShiftResponse(updated, totals);
    });
  }

  // ─── Movimientos de caja ──────────────────────────────────────────────

  async createMovement(
    shiftId: string,
    dto: CreateMovementDto,
  ): Promise<CashMovementResponse> {
    return this.dataSource.transaction(async (manager) => {
      if (dto.id) {
        const existing = await this.repository.findMovementById(dto.id);
        if (existing) {
          if (existing.shift_id !== shiftId) {
            throw new ConflictException(
              'El movimiento pertenece a otro turno.',
            );
          }
          return toMovementResponse(existing);
        }
      }

      const shift = await this.repository.findShiftForUpdate(shiftId, manager);
      if (!shift) throw new NotFoundException('Turno no encontrado.');
      if (shift.status !== 'open') {
        throw new ConflictException(
          'Solo se pueden registrar movimientos en un turno abierto.',
        );
      }

      const movement = await this.repository.insertMovement(manager, {
        id: dto.id ?? randomUUID(),
        shiftId,
        type: dto.type,
        description: dto.description.trim(),
        amount: dto.amount,
        notes: dto.notes?.trim() || null,
        method: dto.method ?? 'efectivo',
      });

      return toMovementResponse(movement);
    });
  }

  async listMovements(
    shiftId: string,
    query: ListMovementsQueryDto,
  ): Promise<CashMovementResponse[]> {
    const shift = await this.repository.findShiftById(shiftId);
    if (!shift) throw new NotFoundException('Turno no encontrado.');

    const rows = await this.repository.findMovementsByShift(
      shiftId,
      query.limit ?? 50,
      query.offset ?? 0,
    );
    return rows.map(toMovementResponse);
  }

  // ─── Helpers ──────────────────────────────────────────────────────────

  private assertNoDuplicateItems(
    items: SaleItemDto[],
  ): void {
    const seen = new Set<string>();
    for (const item of items) {
      const key = `${item.type}-${item.id}`;
      if (seen.has(key)) {
        throw new BadRequestException('La venta contiene ítems repetidos.');
      }
      seen.add(key);
    }
  }

  // Marca como pagada una venta fiada y registra el movimiento de caja
  // en el turno abierto (mismo criterio que al cobrar el saldo con paySale).
  private async collectFiadoSale(
    saleId: string,
    method: MovementMethod,
    manager: EntityManager,
  ): Promise<void> {
    const sale = await this.repository.findSaleForUpdate(saleId, manager);
    if (!sale) throw new NotFoundException('Venta no encontrada.');

    const debtAmount = Number(sale.debt_amount ?? 0);
    if (!Number(sale.is_debt) && debtAmount <= 0) return;

    const shift = await this.repository.findOpenShiftForUpdate(manager);
    if (!shift) throw new ConflictException('Abre caja primero.');

    await this.repository.markSalePaid(saleId, manager, method);

    if (debtAmount > 0) {
      const label =
        sale.payment_method === 'contraentrega' ? 'contraentrega' : 'fiado';
      await this.repository.insertMovement(manager, {
        id: randomUUID(),
        shiftId: shift.id,
        type: 'entry',
        description: `Cobro ${label} #${saleId.slice(0, 8)}`,
        amount: debtAmount,
        notes: null,
        method,
      });
    }
  }

  private async resolveItems(
    manager: EntityManager,
    items: SaleItemDto[],
  ): Promise<{ items: ResolvedItem[]; total: number }> {
    const recipeIds = [
      ...new Set(items.filter((item) => item.type === 'recipe').map((item) => item.id)),
    ];
    const recipes = await this.repository.lockRecipesByIds(manager, recipeIds);
    const ingredients = await this.repository.findRecipeIngredients(recipeIds);

    const ingredientProductIds = [
      ...new Set(ingredients.map((ingredient) => ingredient.product_id)),
    ];
    const directProductIds = items
      .filter((item) => item.type === 'product')
      .map((item) => item.id);
    const productIds = [
      ...new Set([...directProductIds, ...ingredientProductIds]),
    ];
    const products = await this.repository.lockProductsByIds(manager, productIds);

    const productMap = new Map(products.map((product) => [product.id, product]));
    const recipeMap = new Map(recipes.map((recipe) => [recipe.id, recipe]));

    const ingredientsByRecipe = new Map<string, IngredientRow[]>();
    for (const ingredient of ingredients) {
      const list = ingredientsByRecipe.get(ingredient.recipe_id) ?? [];
      list.push(ingredient);
      ingredientsByRecipe.set(ingredient.recipe_id, list);
    }

    const requiredStock = new Map<string, number>();
    const resolved: ResolvedItem[] = [];
    let subtotal = 0;

    for (const item of items) {
      if (item.type === 'product') {
        const product = productMap.get(item.id);
        if (!product || product.deleted_at) {
          throw new BadRequestException(
            'Uno de los productos ya no está disponible.',
          );
        }
        if (product.is_supply) {
          throw new BadRequestException(
            'Los insumos no se pueden vender como producto.',
          );
        }

        requiredStock.set(
          product.id,
          (requiredStock.get(product.id) ?? 0) + item.quantity,
        );
        subtotal += item.price * item.quantity;
        resolved.push({
          type: 'product',
          productId: product.id,
          recipeId: null,
          name: product.name,
          quantity: item.quantity,
          price: item.price,
          cost: Number(product.cost ?? 0),
        });
        continue;
      }

      const recipe = recipeMap.get(item.id);
      if (!recipe || recipe.deleted_at) {
        throw new BadRequestException('Uno de los platos ya no está disponible.');
      }

      const recipeIngredients = ingredientsByRecipe.get(recipe.id) ?? [];
      if (recipeIngredients.length === 0) {
        throw new BadRequestException('La receta no tiene ingredientes.');
      }

      for (const ingredient of recipeIngredients) {
        requiredStock.set(
          ingredient.product_id,
          (requiredStock.get(ingredient.product_id) ?? 0) +
            ingredient.quantity * item.quantity,
        );
      }

      const cost = recipeIngredients.reduce(
        (sum, ingredient) =>
          sum +
          ingredient.quantity *
            Number(productMap.get(ingredient.product_id)?.cost ?? 0),
        0,
      );

      subtotal += item.price * item.quantity;
      resolved.push({
        type: 'recipe',
        productId: null,
        recipeId: recipe.id,
        name: recipe.name,
        quantity: item.quantity,
        price: item.price,
        cost,
      });
    }

    for (const [productId, needed] of requiredStock) {
      const product = productMap.get(productId);
      if (!product || (product.stock ?? 0) < needed) {
        throw new BadRequestException(
          `No hay existencias suficientes para ${product?.name ?? 'un producto'}.`,
        );
      }
    }

    return { items: resolved, total: subtotal };
  }

  private async insertItems(
    manager: EntityManager,
    saleId: string,
    items: ResolvedItem[],
  ): Promise<void> {
    for (const item of items) {
      if (item.type === 'product') {
        await this.repository.insertSaleProduct(manager, {
          id: randomUUID(),
          saleId,
          productId: item.productId!,
          quantity: item.quantity,
          price: item.price,
          cost: item.cost,
        });
      } else {
        await this.repository.insertSaleRecipe(manager, {
          id: randomUUID(),
          saleId,
          recipeId: item.recipeId!,
          quantity: item.quantity,
          price: item.price,
          cost: item.cost,
        });
      }
    }
  }

  private async deductItems(
    manager: EntityManager,
    items: ResolvedItem[],
  ): Promise<void> {
    for (const item of items) {
      if (item.type === 'product') {
        await this.repository.adjustProductStock(
          item.productId!,
          -item.quantity,
          manager,
        );
      } else {
        await this.repository.adjustRecipeStock(
          item.recipeId!,
          item.quantity,
          -1,
          manager,
        );
      }
    }
  }

  private async restoreItems(
    manager: EntityManager,
    items: SaleItemRow[],
  ): Promise<void> {
    for (const item of items) {
      if (item.type === 'product' && item.product_id) {
        await this.repository.adjustProductStock(
          item.product_id,
          item.quantity,
          manager,
        );
      } else if (item.type === 'recipe' && item.recipe_id) {
        await this.repository.adjustRecipeStock(
          item.recipe_id,
          item.quantity,
          1,
          manager,
        );
      }
    }
  }

  private async calculateShiftTotals(
    shift: ShiftRow,
  ): Promise<ShiftTotals> {
    const startISO = shiftStartISO(shift);
    const endISO = shiftEndISO(shift);

    const [sales, expenses, movements] = await Promise.all([
      this.repository.sumSalesForRange(startISO, endISO),
      this.repository.sumExpensesForShift(shift.id, startISO, endISO),
      this.repository.sumMovementsForShift(shift.id),
    ]);

    const cashMov = Number(movements?.cash ?? 0);
    const nequiMov = Number(movements?.nequi ?? 0);
    const cashSales = Number(sales?.cash ?? 0);
    const nequiSales = Number(sales?.nequi ?? 0);
    const otherSales = Number(sales?.other ?? 0);
    const cashExpenses = Number(expenses?.cash ?? 0);
    const nequiExpenses = Number(expenses?.nequi ?? 0);
    const otherExpenses = Number(expenses?.other ?? 0);

    const expectedCash =
      Number(shift.opening_balance) + cashSales + cashMov - cashExpenses;
    const expectedNequi = nequiSales + nequiMov - nequiExpenses;
    const expectedTotal =
      expectedCash +
      expectedNequi +
      otherSales -
      otherExpenses +
      Number(sales?.route ?? 0);

    const movementRows = await this.repository.findMovementsByShift(
      shift.id,
      200,
      0,
    );

    return {
      openingBalance: Number(shift.opening_balance),
      grossSales: Number(sales?.gross ?? 0),
      cashSales,
      nequiSales,
      otherSales,
      fiadoPending: Number(sales?.fiado ?? 0),
      inRoute: Number(sales?.route ?? 0),
      cashExpenses,
      nequiExpenses,
      otherExpenses,
      cashMovementsNet: cashMov,
      nequiMovementsNet: nequiMov,
      expectedCash,
      expectedNequi,
      expectedTotal,
      movements: movementRows.map(toMovementResponse),
    };
  }
}