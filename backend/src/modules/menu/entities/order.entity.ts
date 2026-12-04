import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

@Entity('orders')
export class Order {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ name: 'client_id', type: 'uuid', nullable: true })
  clientId: string | null;

  @Column({ name: 'customer_name' })
  customerName: string;

  @Column({ name: 'customer_phone', default: '' })
  customerPhone: string;

  @Column({ name: 'delivery_type' })
  deliveryType: string;

  @Column({ name: 'delivery_address', type: 'text', nullable: true })
  deliveryAddress: string | null;

  @Column({ type: 'text', nullable: true })
  comments: string | null;

  @Column({ name: 'total_price', type: 'numeric' })
  totalPrice: string;

  @Column()
  status: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'table_id', type: 'int', nullable: true })
  tableId: number | null;

  @Column()
  origin: string;

  @Column({ name: 'kitchen_status' })
  kitchenStatus: string;

  @Column({ name: 'cashier_status' })
  cashierStatus: string;

  @Column({
    name: 'order_number',
    type: 'bigint',
    nullable: true,
    insert: false,
    update: false,
  })
  orderNumber: string | null;
}
