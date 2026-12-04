import { IsIn } from 'class-validator';
import { KITCHEN_STATUSES, type KitchenStatus } from './update-order-status.dto.js';

export class UpdateKitchenStatusDto {
  @IsIn(KITCHEN_STATUSES)
  kitchenStatus: KitchenStatus;
}