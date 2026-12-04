import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('recipe_ingredients')
export class RecipeIngredient {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ name: 'recipe_id', type: 'uuid' })
  recipeId: string;

  @Column({ name: 'product_id', type: 'uuid' })
  productId: string;

  @Column({ type: 'float' })
  quantity: number;

  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
