import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('order_items')
export class OrderItem {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ name: 'order_id', type: 'uuid' })
  orderId: string;

  @Column({ name: 'product_id', type: 'uuid', nullable: true })
  productId: string | null;

  @Column({ name: 'recipe_id', type: 'uuid', nullable: true })
  recipeId: string | null;

  @Column({ type: 'int' })
  quantity: number;

  @Column({ name: 'price_at_time', type: 'numeric' })
  priceAtTime: string;
}
