export type Role = 'admin' | 'warehouse' | 'sales';
export type OrderStatus = 'draft' | 'approved' | 'shipped' | 'completed' | 'cancelled';
export type OrderAction = 'edit' | 'approve' | 'ship' | 'complete' | 'cancel';
export type ExportType = 'stocks' | 'orders' | 'movements';

export interface User { id: number; name: string; email: string; role: Role }
export interface Warehouse { id: number; code: string; name: string }
export interface ProductRef { id: number; sku: string; name: string; unit: string; photo_url: string | null }

export interface Product extends ProductRef {
  price: number;
  reorder_level: number;
  is_active: boolean;
  on_hand: number;
  available: number;
}

export interface WarehouseStock { warehouse: Warehouse; on_hand: number; reserved: number; available: number }

export interface Movement {
  id: number;
  type: 'receipt' | 'adjustment' | 'shipment';
  quantity: number;
  balance_after: number;
  note: string | null;
  product: ProductRef;
  warehouse: Warehouse;
  order: { id: number; number: string } | null;
  user: string;
  created_at: string;
}

export interface OrderSummary {
  id: number;
  number: string;
  customer_name: string;
  status: OrderStatus;
  total: number;
  note: string | null;
  warehouse: Warehouse;
  created_by: string;
  created_at: string;
}

export interface Order extends OrderSummary {
  items: { product: ProductRef; quantity: number; unit_price: number; subtotal: number }[];
  histories: { from: OrderStatus | null; to: OrderStatus; user: string; at: string }[];
  actions: OrderAction[];
}

export interface Shortage { product_id: number; sku: string; name: string; requested: number; available: number }

export interface Dashboard {
  active_products: number;
  low_stock_count: number;
  low_stock: Product[];
  stock_value: number;
  orders_by_status: Record<OrderStatus, number>;
  shipped_per_day: { date: string; orders: number; total: number }[];
}

export interface ExportFile { id: number; type: ExportType; status: 'pending' | 'ready' | 'failed'; created_at: string }

export interface Page<T> { data: T[]; meta: { current_page: number; last_page: number; total: number } }
export interface Single<T> { data: T }
