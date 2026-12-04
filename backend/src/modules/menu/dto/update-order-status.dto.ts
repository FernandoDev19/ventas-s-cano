import { IsIn, IsOptional } from 'class-validator';
import { ORDER_STATUSES, type OrderStatus } from './list-orders-query.dto.js';

export const KITCHEN_STATUSES = ['unseen', 'pending', 'ready'] as const;
export type KitchenStatus = (typeof KITCHEN_STATUSES)[number];

export const CASHIER_STATUSES = ['pending', 'accepted', 'rejected'] as const;
export type CashierStatus = (typeof CASHIER_STATUSES)[number];

export class UpdateOrderStatusDto {
  @IsIn(ORDER_STATUSES)
  status: OrderStatus;

  @IsOptional()
  @IsIn(KITCHEN_STATUSES)
  kitchenStatus?: KitchenStatus;

  @IsOptional()
  @IsIn(CASHIER_STATUSES)
  cashierStatus?: CashierStatus;
}