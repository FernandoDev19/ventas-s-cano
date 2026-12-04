import { IsIn } from 'class-validator';

export class TableServiceRequestDto {
  @IsIn(['por_cobrar', 'esperando_cuenta'])
  status: 'por_cobrar' | 'esperando_cuenta';
}
