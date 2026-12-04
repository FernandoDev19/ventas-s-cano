import { IsBoolean, IsInt, IsUUID, Max, Min } from 'class-validator';

export class OrderItemDto {
  @IsUUID()
  id: string;

  @IsBoolean()
  is_recipe: boolean;

  @IsInt()
  @Min(1)
  @Max(1000)
  quantity: number;
}
