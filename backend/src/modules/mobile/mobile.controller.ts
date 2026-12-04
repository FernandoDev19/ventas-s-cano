import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { AuthUser } from '../auth/auth-user.type.js';
import { MobileService } from './mobile.service.js';
import { ReconcileSaleDto } from './dto/reconcile-sale.dto.js';
import { CatalogQueryDto } from './dto/catalog-query.dto.js';

@Controller('mobile')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MobileController {
  constructor(private readonly mobileService: MobileService) {}

  @Get('catalog/categories')
  @Roles('admin', 'cashier', 'kitchen')
  getCategories() {
    return this.mobileService.getCategories();
  }

  @Get('catalog/products')
  @Roles('admin', 'cashier', 'kitchen')
  getProducts(@Query() query: CatalogQueryDto) {
    return this.mobileService.getProducts(query.category_id);
  }

  @Get('catalog/recipes')
  @Roles('admin', 'cashier', 'kitchen')
  getRecipes() {
    return this.mobileService.getRecipes();
  }

  @Post('sales/reconcile')
  @Roles('admin', 'cashier')
  reconcileSale(
    @CurrentUser() user: AuthUser,
    @Body() dto: ReconcileSaleDto,
  ) {
    return this.mobileService.reconcileSale(user.id, dto);
  }
}