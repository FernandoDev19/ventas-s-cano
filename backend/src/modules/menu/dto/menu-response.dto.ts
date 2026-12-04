export class CategoryResponseDto {
  id: string;
  name: string;
}

export class MenuItemResponseDto {
  id: string;
  name: string;
  description?: string;
  image_url?: string;
  price: number;
  stock: number;
  category_id: string;
  is_recipe: boolean;
}

export class AllowNoStockResponseDto {
  allowNoStock: boolean;
}
