import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { MenuService } from './menu.service.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { MenuQueryDto } from './dto/menu-query.dto.js';
import { PopularQueryDto } from './dto/popular-query.dto.js';
import { TableServiceRequestDto } from './dto/table-service-request.dto.js';

@Controller('menu')
export class MenuController {
  constructor(private readonly menuService: MenuService) {}

  @Get('categories')
  getCategories() {
    return this.menuService.getCategories();
  }

  @Get('items')
  getItems(@Query() query: MenuQueryDto) {
    return this.menuService.getItems(query.categoryId);
  }

  @Get('popular')
  getPopular(@Query() query: PopularQueryDto) {
    return this.menuService.getPopular(query.limit ?? 6);
  }

  @Get('settings/allow-no-stock')
  getAllowNoStock() {
    return this.menuService.getAllowNoStock();
  }

  @Post('orders')
  createOrder(@Body() dto: CreateOrderDto) {
    return this.menuService.createOrder(dto);
  }

  @Get('orders/:id/status')
  getOrderStatus(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.menuService.getOrderStatus(id);
  }

  @Post('tables/:number/service-request')
  requestTableService(
    @Param('number', ParseIntPipe) number: number,
    @Body() dto: TableServiceRequestDto,
  ) {
    return this.menuService.requestTableService(number, dto.status);
  }
}
