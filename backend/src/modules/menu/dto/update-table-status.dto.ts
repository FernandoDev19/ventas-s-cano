import { IsIn } from 'class-validator';

export const TABLE_STATUSES = [
  'libre',
  'ocupada',
  'esperando_cuenta',
  'por_cobrar',
] as const;

export type TableStatus = (typeof TABLE_STATUSES)[number];

export class UpdateTableStatusDto {
  @IsIn(TABLE_STATUSES)
  status: TableStatus;
}