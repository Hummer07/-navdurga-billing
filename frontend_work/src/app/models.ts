export interface Product {
  id: string;
  name: string;
  category: string;
  rate: number;
  stock: number;
  minStock: number;
}

export interface BillItem {
  productId: string | null; // null = custom item (stock not tracked)
  category: string;
  description: string;
  qty: number;
  rate: number;
  amount: number;
}

export type BillStatus = 'ACTIVE' | 'CANCELLED';

export interface Bill {
  id: string;
  billNo: string;
  date: string; // yyyy-mm-dd
  customerName: string;
  mobile: string;
  address: string;
  paymentMode: string;
  items: BillItem[];
  subtotal: number;
  discount: number;
  grandTotal: number;
  status: BillStatus;
  createdAt: string;
}

export type MovementType = 'SALE' | 'PURCHASE' | 'CANCEL_RETURN' | 'ADJUSTMENT' | 'OPENING';

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  type: MovementType;
  qtyChange: number;
  refBillNo?: string;
  note?: string;
  createdAt: string;
}

export interface BillDraft {
  date: string;
  customerName: string;
  mobile: string;
  address: string;
  paymentMode: string;
  items: BillItem[];
  discount: number;
}

export const PAYMENT_MODES = ['Cash', 'UPI', 'Card', 'Credit (Udhaar)'];
