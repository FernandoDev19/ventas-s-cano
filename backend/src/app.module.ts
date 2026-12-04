import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { DatabaseModule } from './core/database/database.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { CashierModule } from './modules/cashier/cashier.module.js';
import { MenuModule } from './modules/menu/menu.module.js';
import { MobileModule } from './modules/mobile/mobile.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    CatalogModule,
    CashierModule,
    MenuModule,
    MobileModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
