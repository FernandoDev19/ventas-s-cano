import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { MenuController } from './menu.controller.js';
import { MenuService } from './menu.service.js';
import { MenuRepository } from './repositories/menu.repository.js';
import { OrdersController } from './orders.controller.js';
import { Category } from './entities/category.entity.js';
import { Client } from './entities/client.entity.js';
import { Order } from './entities/order.entity.js';
import { OrderItem } from './entities/order-item.entity.js';
import { Product } from './entities/product.entity.js';
import { Recipe } from './entities/recipe.entity.js';
import { RecipeIngredient } from './entities/recipe-ingredient.entity.js';
import { Table as TableEntity } from './entities/table.entity.js';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([
      Category,
      Client,
      Order,
      OrderItem,
      Product,
      Recipe,
      RecipeIngredient,
      TableEntity,
    ]),
  ],
  controllers: [MenuController, OrdersController],
  providers: [MenuService, MenuRepository],
})
export class MenuModule {}