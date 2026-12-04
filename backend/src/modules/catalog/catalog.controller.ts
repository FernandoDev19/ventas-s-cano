import {
  Body,
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { CatalogService } from './catalog.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { CreateRecipeDto } from './dto/create-recipe.dto.js';
import { StockUpdateDto } from './dto/stock-update.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { UpdateRecipeDto } from './dto/update-recipe.dto.js';

@Controller('mobile/catalog')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Post('categories')
  @Roles('admin')
  createCategory(@Body() dto: CreateCategoryDto) {
    return this.catalogService.createCategory(dto);
  }

  @Patch('categories/:id')
  @Roles('admin')
  updateCategory(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.catalogService.updateCategory(id, dto);
  }

  @Delete('categories/:id')
  @Roles('admin')
  deleteCategory(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.catalogService.deleteCategory(id);
  }

  @Post('products')
  @Roles('admin')
  createProduct(@Body() dto: CreateProductDto) {
    return this.catalogService.createProduct(dto);
  }

  @Patch('products/:id')
  @Roles('admin')
  updateProduct(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.catalogService.updateProduct(id, dto);
  }

  @Delete('products/:id')
  @Roles('admin')
  deleteProduct(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.catalogService.deleteProduct(id);
  }

  @Patch('products/:id/stock')
  @Roles('admin', 'cashier')
  updateStock(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: StockUpdateDto,
  ) {
    return this.catalogService.adjustStock(id, dto);
  }

  @Post('recipes')
  @Roles('admin')
  createRecipe(@Body() dto: CreateRecipeDto) {
    return this.catalogService.createRecipe(dto);
  }

  @Patch('recipes/:id')
  @Roles('admin')
  updateRecipe(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateRecipeDto,
  ) {
    return this.catalogService.updateRecipe(id, dto);
  }

  @Delete('recipes/:id')
  @Roles('admin')
  deleteRecipe(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.catalogService.deleteRecipe(id);
  }
}