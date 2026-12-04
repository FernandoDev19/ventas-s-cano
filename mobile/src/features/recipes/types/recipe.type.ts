export type RecipeIngredientType = {
  id?: string;
  recipe_id?: string;
  product_id: string;
  product_name?: string;
  product_image?: string;
  quantity: number;
  product_cost?: number;
  product_stock?: number;
  sincronizado?: 0 | 1;
  updated_at?: string;
};

export type RecipeType = {
  id?: string;
  name: string;
  description?: string;
  image_url?: string;
  cost?: number;
  selling_price: number;
  category_id?: string | null;
  ingredients?: RecipeIngredientType[];
  maxUnits?: number;
  // Calculated field: true if all ingredients have enough stock
  canPrepare?: boolean;
  stock?: number;
  sincronizado?: 0 | 1;
  updated_at?: string;
};
