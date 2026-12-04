import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('tables')
export class Table {
  @PrimaryColumn('int')
  id: number;

  @Column({ name: 'number_mesa' })
  numberMesa: number;

  @Column()
  status: string;

  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @Column({ name: 'updated_at', type: 'timestamptz', nullable: true })
  updatedAt: Date | null;
}
