import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.type.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { ListOrdersQueryDto } from './dto/list-orders-query.dto.js';
import { UpdateCashierStatusDto } from './dto/update-cashier-status.dto.js';
import { UpdateKitchenStatusDto } from './dto/update-kitchen-status.dto.js';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto.js';
import { UpdateTableStatusDto } from './dto/update-table-status.dto.js';
import { TableServiceRequestDto } from './dto/table-service-request.dto.js';
import { MenuService } from './menu.service.js';

@Controller('mobile')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrdersController {
  constructor(private readonly menuService: MenuService) {}

  @Post('orders')
  @Roles('admin', 'cashier')
  createOrder(@Body() dto: CreateOrderDto) {
    return this.menuService.createOrder(dto);
  }

  @Get('orders')
  @Roles('admin', 'cashier', 'kitchen')
  getOrders(@Query() query: ListOrdersQueryDto) {
    return this.menuService.getOrdersByStatus(
      query.status ?? 'pending',
      query.limit ?? 50,
    );
  }

  @Get('orders/:id')
  @Roles('admin', 'cashier', 'kitchen')
  getOrder(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.menuService.getOrderById(id);
  }

  @Patch('orders/:id/status')
  @Roles('admin', 'cashier', 'kitchen')
  updateOrderStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateOrderStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.menuService.updateOrderStatus(id, dto, user);
  }

  @Patch('orders/:id/kitchen-status')
  @Roles('admin', 'cashier', 'kitchen')
  updateKitchenStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateKitchenStatusDto,
  ) {
    return this.menuService.updateKitchenStatus(id, dto.kitchenStatus);
  }

  @Patch('orders/:id/cashier-status')
  @Roles('admin', 'cashier')
  updateCashierStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCashierStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.menuService.updateCashierStatus(id, dto.cashierStatus, user);
  }

  @Post('tables/:number/service-request')
  @Roles('admin', 'cashier')
  requestTableService(
    @Param('number', ParseIntPipe) number: number,
    @Body() dto: TableServiceRequestDto,
  ) {
    return this.menuService.requestTableService(number, dto.status);
  }

  @Get('tables')
  @Roles('admin', 'cashier')
  getTables() {
    return this.menuService.getTables();
  }

  @Patch('tables/:id')
  @Roles('admin', 'cashier')
  updateTable(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTableStatusDto,
  ) {
    return this.menuService.updateTableStatusById(id, dto.status);
  }
}