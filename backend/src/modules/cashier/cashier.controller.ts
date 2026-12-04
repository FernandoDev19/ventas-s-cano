import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { CashierService } from './cashier.service.js';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import { ListSalesQueryDto } from './dto/list-sales-query.dto.js';
import { UpdateSaleDto } from './dto/update-sale.dto.js';
import { CancelSaleDto } from './dto/cancel-sale.dto.js';
import { PaySaleDto } from './dto/pay-sale.dto.js';
import { CreateDeliveryDto } from './dto/create-delivery.dto.js';
import { ListDeliveriesQueryDto } from './dto/list-deliveries-query.dto.js';
import { DispatchDeliveryDto } from './dto/dispatch-delivery.dto.js';
import { DeliveredDeliveryDto } from './dto/delivered-delivery.dto.js';
import { SettleDeliveryDto } from './dto/settle-delivery.dto.js';
import { CancelDeliveryDto } from './dto/cancel-delivery.dto.js';
import { OpenShiftDto } from './dto/open-shift.dto.js';
import { CloseShiftDto } from './dto/close-shift.dto.js';
import { CreateMovementDto } from './dto/create-movement.dto.js';
import { ListMovementsQueryDto } from './dto/list-movements-query.dto.js';
import { ListShiftsQueryDto } from './dto/list-shifts-query.dto.js';

@Controller('mobile')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CashierController {
  constructor(private readonly cashierService: CashierService) {}

  @Post('sales')
  @Roles('admin', 'cashier')
  createSale(@Body() dto: CreateSaleDto) {
    return this.cashierService.createSale(dto);
  }

  @Get('sales')
  @Roles('admin', 'cashier')
  getSales(@Query() query: ListSalesQueryDto) {
    return this.cashierService.getSales(query);
  }

  @Get('sales/:id')
  @Roles('admin', 'cashier')
  getSale(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.cashierService.getSale(id);
  }

  @Patch('sales/:id')
  @Roles('admin', 'cashier')
  updateSale(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateSaleDto,
  ) {
    return this.cashierService.updateSale(id, dto);
  }

  @Post('sales/:id/cancel')
  @Roles('admin', 'cashier')
  cancelSale(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CancelSaleDto,
  ) {
    return this.cashierService.cancelSale(id, dto);
  }

  @Post('sales/:id/pay')
  @Roles('admin', 'cashier')
  paySale(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: PaySaleDto,
  ) {
    return this.cashierService.paySale(id, dto);
  }

  @Post('deliveries')
  @Roles('admin', 'cashier')
  createDelivery(@Body() dto: CreateDeliveryDto) {
    return this.cashierService.createDelivery(dto);
  }

  @Get('deliveries')
  @Roles('admin', 'cashier')
  getDeliveries(@Query() query: ListDeliveriesQueryDto) {
    return this.cashierService.getDeliveries(query);
  }

  @Get('deliveries/:id')
  @Roles('admin', 'cashier')
  getDelivery(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.cashierService.getDelivery(id);
  }

  @Post('deliveries/:id/dispatch')
  @Roles('admin', 'cashier')
  dispatchDelivery(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: DispatchDeliveryDto,
  ) {
    return this.cashierService.dispatchDelivery(id, dto);
  }

  @Post('deliveries/:id/delivered')
  @Roles('admin', 'cashier')
  markDeliveryDelivered(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: DeliveredDeliveryDto,
  ) {
    return this.cashierService.markDeliveryDelivered(id, dto);
  }

  @Post('deliveries/:id/settle')
  @Roles('admin', 'cashier')
  settleDelivery(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SettleDeliveryDto,
  ) {
    return this.cashierService.settleDelivery(id, dto);
  }

  @Post('deliveries/:id/cancel')
  @Roles('admin', 'cashier')
  cancelDelivery(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CancelDeliveryDto,
  ) {
    return this.cashierService.cancelDelivery(id, dto);
  }

  @Post('shifts')
  @Roles('admin', 'cashier')
  openShift(@Body() dto: OpenShiftDto) {
    return this.cashierService.openShift(dto);
  }

  @Get('shifts/current')
  @Roles('admin', 'cashier')
  getCurrentShift() {
    return this.cashierService.getCurrentShift();
  }

  @Get('shifts')
  @Roles('admin', 'cashier')
  getShiftHistory(@Query() query: ListShiftsQueryDto) {
    return this.cashierService.getShiftHistory(
      query.limit ?? 30,
      query.date ?? null,
    );
  }

  // Debe ir después de /shifts/current y antes de /shifts/:id.
  @Get('shifts/:id')
  @Roles('admin', 'cashier')
  getShift(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.cashierService.getShift(id);
  }

  @Post('shifts/:id/close')
  @Roles('admin', 'cashier')
  closeShift(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CloseShiftDto,
  ) {
    return this.cashierService.closeShift(id, dto);
  }

  @Post('shifts/:id/movements')
  @Roles('admin', 'cashier')
  createMovement(
    @Param('id', new ParseUUIDPipe()) shiftId: string,
    @Body() dto: CreateMovementDto,
  ) {
    return this.cashierService.createMovement(shiftId, dto);
  }

  @Get('shifts/:id/movements')
  @Roles('admin', 'cashier')
  listMovements(
    @Param('id', new ParseUUIDPipe()) shiftId: string,
    @Query() query: ListMovementsQueryDto,
  ) {
    return this.cashierService.listMovements(shiftId, query);
  }
}