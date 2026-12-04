import { IsIn } from 'class-validator';
import { CASHIER_STATUSES, type CashierStatus } from './update-order-status.dto.js';

export class UpdateCashierStatusDto {
  @IsIn(CASHIER_STATUSES)
  cashierStatus: CashierStatus;
}