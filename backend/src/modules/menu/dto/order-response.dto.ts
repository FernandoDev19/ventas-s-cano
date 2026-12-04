export class CreateOrderResponseDto {
  orderId: string;
  orderNumber: number;
  totalPrice: number;
}

export class OrderStatusResponseDto {
  orderNumber: number;
  status: string;
  cashierStatus: string | null;
  deliveryType: string;
  totalPrice: number;
  createdAt: Date;
}

export class OrderItemResponseDto {
  id: string;
  productId: string | null;
  recipeId: string | null;
  quantity: number;
  priceAtTime: number;
  productName: string | null;
  recipeName: string | null;
}

export class OrderResponseDto {
  orderId: string;
  orderNumber: number | null;
  clientId: string | null;
  customerName: string;
  customerPhone: string;
  deliveryType: string;
  deliveryAddress: string | null;
  comments: string | null;
  totalPrice: number;
  status: string;
  kitchenStatus: string;
  cashierStatus: string | null;
  createdAt: Date;
  tableId: number | null;
  origin: string;
  items: OrderItemResponseDto[];
}

export class OrderUpdatedResponseDto {
  orderId: string;
  orderNumber: number;
  status: string;
  kitchenStatus: string;
  cashierStatus: string | null;
  deliveryType: string;
  totalPrice: number;
  createdAt: Date;
}

export class TableResponseDto {
  id: number;
  numberMesa: number;
  status: string;
  createdAt: Date | null;
}