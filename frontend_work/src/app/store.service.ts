import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Bill, BillDraft, Product, StockMovement, MovementType } from './models';
import { environment } from '../environments/environment';

interface CategoryDto { id: number; name: string; }
interface ProductDto { id: number; name: string; categoryId: number; category: string; rate: number; stockQty: number; minStock: number; lowStock: boolean; }
interface BillItemDto { productId: number | null; category: string; description: string; qty: number; rate: number; amount: number; }
interface BillDto { id: number; billNo: string; date: string; customerName: string; mobile: string; address: string; paymentMode: string; items: BillItemDto[]; subtotal: number; discount: number; grandTotal: number; status: 'ACTIVE'|'CANCELLED'; createdAt: string; }
interface BillSummaryDto { id: number; billNo: string; date: string; customerName: string; mobile: string; paymentMode: string; grandTotal: number; status: 'ACTIVE'|'CANCELLED'; }
interface MovementDto { id: number; productId: number; productName: string; type: MovementType; qtyChange: number; refBillNo?: string; note?: string; createdAt: string; }

export type SaveResult = { ok: true; bill: Bill } | { ok: false; error: string };
const api = environment.apiBaseUrl;
const messageOf = (e: unknown) => e instanceof HttpErrorResponse
  ? (e.error?.message || e.message || 'The server could not complete the request.')
  : 'The server could not be reached. Check that the backend is running.';

@Injectable({ providedIn: 'root' })
export class Store {
  private readonly http = inject(HttpClient);
  readonly categories = signal<string[]>([]);
  readonly products = signal<Product[]>([]);
  readonly bills = signal<Bill[]>([]);
  readonly movements = signal<StockMovement[]>([]);
  private categoryIds = new Map<string, number>();
  private loaded = false;

  constructor() { void this.refreshAll(); }

  async refreshAll(): Promise<void> {
    try {
      const [cats, products, bills, movements] = await Promise.all([
        firstValueFrom(this.http.get<CategoryDto[]>(`${api}/categories`)),
        firstValueFrom(this.http.get<ProductDto[]>(`${api}/products`)),
        firstValueFrom(this.http.get<BillSummaryDto[]>(`${api}/bills`)),
        firstValueFrom(this.http.get<MovementDto[]>(`${api}/stock/movements?limit=100`)),
      ]);
      this.categoryIds = new Map(cats.map(c => [c.name, c.id]));
      this.categories.set(cats.map(c => c.name));
      this.products.set(products.map(p => this.mapProduct(p)));
      this.bills.set(bills.map(b => this.mapSummary(b)));
      this.movements.set(movements.map(m => this.mapMovement(m)));
      this.loaded = true;
    } catch (e) { console.error('Initial API load failed:', messageOf(e)); }
  }

  private mapProduct(p: ProductDto): Product {
    return { id: String(p.id), name: p.name, category: p.category, rate: Number(p.rate),
      stock: Number(p.stockQty), minStock: Number(p.minStock) };
  }
  private mapSummary(b: BillSummaryDto): Bill {
    return { id: String(b.id), billNo: b.billNo, date: b.date, customerName: b.customerName,
      mobile: b.mobile, address: '', paymentMode: b.paymentMode, items: [], subtotal: Number(b.grandTotal),
      discount: 0, grandTotal: Number(b.grandTotal), status: b.status, createdAt: '' };
  }
  private mapBill(b: BillDto): Bill {
    const items = b.items.map(i => ({ productId: i.productId == null ? null : String(i.productId),
      category: i.category || '', description: i.description, qty: Number(i.qty), rate: Number(i.rate), amount: Number(i.amount) }));
    return { id: String(b.id), billNo: b.billNo, date: b.date, customerName: b.customerName,
      mobile: b.mobile, address: b.address, paymentMode: b.paymentMode, items, subtotal: Number(b.subtotal),
      discount: Number(b.discount), grandTotal: Number(b.grandTotal), status: b.status, createdAt: b.createdAt };
  }
  private mapMovement(m: MovementDto): StockMovement {
    return { id: String(m.id), productId: String(m.productId), productName: m.productName, type: m.type,
      qtyChange: Number(m.qtyChange), refBillNo: m.refBillNo, note: m.note, createdAt: m.createdAt };
  }
  private async refreshProducts(): Promise<void> {
    const [ps, cs] = await Promise.all([
      firstValueFrom(this.http.get<ProductDto[]>(`${api}/products`)),
      firstValueFrom(this.http.get<CategoryDto[]>(`${api}/categories`)),
    ]);
    this.categoryIds = new Map(cs.map(c => [c.name, c.id]));
    this.categories.set(cs.map(c => c.name));
    this.products.set(ps.map(p => this.mapProduct(p)));
  }
  private async refreshMovements(): Promise<void> {
    const ms = await firstValueFrom(this.http.get<MovementDto[]>(`${api}/stock/movements?limit=100`));
    this.movements.set(ms.map(m => this.mapMovement(m)));
  }

  previewNextBillNo(): string { return 'Generated when saved'; }
  getBill(id: string): Bill | undefined { return this.bills().find(b => b.id === id); }
  async fetchBill(id: string): Promise<Bill> {
    const b = await firstValueFrom(this.http.get<BillDto>(`${api}/bills/${id}`));
    const bill = this.mapBill(b);
    this.bills.update(list => [bill, ...list.filter(x => x.id !== bill.id)]);
    return bill;
  }
  async searchBills(q: string, date: string): Promise<void> {
    let params = new HttpParams();
    if (q.trim()) params = params.set('q', q.trim());
    if (date) params = params.set('date', date);
    const result = await firstValueFrom(this.http.get<BillSummaryDto[]>(`${api}/bills`, { params }));
    this.bills.set(result.map(b => this.mapSummary(b)));
  }
  async saveBill(draft: BillDraft): Promise<SaveResult> {
    const items = draft.items.filter(i => i.qty > 0 && (i.description.trim() || i.productId));
    if (!items.length) return { ok: false, error: 'Add at least one item with a quantity.' };
    try {
      const body = { date: draft.date, customerName: draft.customerName, mobile: draft.mobile,
        address: draft.address, paymentMode: draft.paymentMode, discount: draft.discount,
        items: items.map(i => ({ productId: i.productId ? Number(i.productId) : null, category: i.category,
          description: i.description, qty: i.qty, rate: i.rate })) };
      const created = this.mapBill(await firstValueFrom(this.http.post<BillDto>(`${api}/bills`, body)));
      this.bills.update(list => [created, ...list]);
      await this.refreshProducts(); await this.refreshMovements();
      return { ok: true, bill: created };
    } catch (e) { return { ok: false, error: messageOf(e) }; }
  }
  async cancelBill(id: string): Promise<string | null> {
    try {
      const b = this.mapBill(await firstValueFrom(this.http.post<BillDto>(`${api}/bills/${id}/cancel`, {})));
      this.bills.update(list => [b, ...list.filter(x => x.id !== b.id)]);
      await this.refreshProducts(); await this.refreshMovements(); return null;
    } catch (e) { return messageOf(e); }
  }
  async addProduct(p: Omit<Product, 'id'>): Promise<string | null> {
    const categoryId = this.categoryIds.get(p.category);
    if (!categoryId) return 'Choose a valid category.';
    try {
      await firstValueFrom(this.http.post<ProductDto>(`${api}/products`, {
        name: p.name, categoryId, rate: p.rate, openingStock: p.stock, minStock: p.minStock
      }));
      await this.refreshProducts(); await this.refreshMovements(); return null;
    } catch (e) { return messageOf(e); }
  }
  async updateRate(productId: string, rate: number): Promise<string | null> {
    try {
      await firstValueFrom(this.http.patch<ProductDto>(`${api}/products/${productId}/rate`, { rate }));
      await this.refreshProducts(); return null;
    } catch (e) { return messageOf(e); }
  }
  async addStock(productId: string, qty: number, note = 'Purchase'): Promise<string | null> {
    try {
      await firstValueFrom(this.http.post<ProductDto>(`${api}/products/${productId}/stock/add`, { qty, note }));
      await this.refreshProducts(); await this.refreshMovements(); return null;
    } catch (e) { return messageOf(e); }
  }
  async setStock(productId: string, stock: number): Promise<string | null> {
    try {
      await firstValueFrom(this.http.put<ProductDto>(`${api}/products/${productId}/stock`, { stockQty: stock, note: 'Manual correction' }));
      await this.refreshProducts(); await this.refreshMovements(); return null;
    } catch (e) { return messageOf(e); }
  }
  async addCategory(name: string): Promise<string | null> {
    try {
      await firstValueFrom(this.http.post<CategoryDto>(`${api}/categories`, { name }));
      await this.refreshProducts(); return null;
    } catch (e) { return messageOf(e); }
  }
}
