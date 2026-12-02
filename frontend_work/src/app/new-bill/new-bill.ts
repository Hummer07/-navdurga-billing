import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { amountInWords } from '../amount-words';
import { BillItem, PAYMENT_MODES } from '../models';
import { Store } from '../store.service';

interface Row {
  category: string;
  productId: string;
  custom: boolean;
  description: string;
  qty: number | null;
  rate: number | null;
}

const emptyRow = (): Row => ({ category: '', productId: '', custom: false, description: '', qty: null, rate: null });
const todayIso = () => {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};
const toNum = (v: string): number | null => {
  const n = parseFloat(v);
  return isNaN(n) ? null : n;
};

const MAX_ROWS = 30;

@Component({
  selector: 'app-new-bill',
  templateUrl: './new-bill.html',
  styleUrl: './new-bill.css',
})
export class NewBill {
  protected readonly store = inject(Store);
  private readonly router = inject(Router);

  protected readonly paymentModes = PAYMENT_MODES;
  protected readonly maxRows = MAX_ROWS;

  protected readonly date = signal(todayIso());
  protected readonly customerName = signal('');
  protected readonly mobile = signal('');
  protected readonly address = signal('');
  protected readonly paymentMode = signal(PAYMENT_MODES[0]);
  protected readonly discount = signal<number | null>(null);
  protected readonly rows = signal<Row[]>(Array.from({ length: 5 }, emptyRow));
  protected readonly error = signal('');

  protected readonly billNo = computed(() => this.store.previewNextBillNo());
  protected readonly subtotal = computed(() => this.rows().reduce((s, r) => s + this.amount(r), 0));
  protected readonly discountValue = computed(() => Math.min(Math.max(this.discount() ?? 0, 0), this.subtotal()));
  protected readonly grandTotal = computed(() => this.subtotal() - this.discountValue());
  protected readonly words = computed(() => amountInWords(this.grandTotal()));

  protected val(e: Event): string {
    return (e.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected amount(r: Row): number {
    return Math.round((r.qty ?? 0) * (r.rate ?? 0) * 100) / 100;
  }

  protected productsFor(category: string) {
    return this.store.products().filter((p) => p.category === category);
  }

  protected stockOf(r: Row): number | null {
    if (!r.productId) return null;
    return this.store.products().find((p) => p.id === r.productId)?.stock ?? null;
  }

  /** Total qty of this product across all rows, compared with stock. */
  protected isOver(r: Row): boolean {
    if (!r.productId) return false;
    const stock = this.stockOf(r);
    if (stock === null) return false;
    const used = this.rows()
      .filter((x) => x.productId === r.productId)
      .reduce((s, x) => s + (x.qty ?? 0), 0);
    return used > stock;
  }

  private patch(i: number, change: Partial<Row>): void {
    this.rows.update((list) => list.map((r, idx) => (idx === i ? { ...r, ...change } : r)));
  }

  protected onCategory(i: number, value: string): void {
    this.patch(i, { category: value, productId: '', custom: false, description: '', rate: null });
  }

  protected onProduct(i: number, value: string): void {
    if (value === '__custom__') {
      this.patch(i, { productId: '', custom: true, description: '', rate: null });
      return;
    }
    const p = this.store.products().find((x) => x.id === value);
    if (!p) {
      this.patch(i, { productId: '', custom: false, description: '', rate: null });
      return;
    }
    const current = this.rows()[i];
    this.patch(i, {
      productId: p.id,
      custom: false,
      description: p.name,
      rate: p.rate,
      qty: current.qty ?? 1,
    });
  }

  protected onDesc(i: number, value: string): void {
    this.patch(i, { description: value });
  }

  protected onQty(i: number, value: string): void {
    this.patch(i, { qty: toNum(value) });
  }

  protected onRate(i: number, value: string): void {
    this.patch(i, { rate: toNum(value) });
  }

  protected onDiscount(value: string): void {
    this.discount.set(toNum(value));
  }

  protected addRow(): void {
    if (this.rows().length < MAX_ROWS) this.rows.update((l) => [...l, emptyRow()]);
  }

  protected removeRow(i: number): void {
    this.rows.update((l) => (l.length > 1 ? l.filter((_, idx) => idx !== i) : [emptyRow()]));
  }

  protected clear(): void {
    this.date.set(todayIso());
    this.customerName.set('');
    this.mobile.set('');
    this.address.set('');
    this.paymentMode.set(PAYMENT_MODES[0]);
    this.discount.set(null);
    this.rows.set(Array.from({ length: 5 }, emptyRow));
    this.error.set('');
  }

  protected async save(): Promise<void> {
    this.error.set('');

    const mobile = this.mobile().trim();
    if (mobile && !/^\d{10}$/.test(mobile)) {
      this.error.set('Mobile number must be 10 digits.');
      return;
    }

    const items: BillItem[] = [];
    const list = this.rows();
    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      if (!(r.qty && r.qty > 0)) continue;
      if (!r.description.trim()) {
        this.error.set(`Row ${i + 1}: choose an item or describe the custom item.`);
        return;
      }
      if (r.rate === null || r.rate < 0) {
        this.error.set(`Row ${i + 1}: enter the rate.`);
        return;
      }
      items.push({
        productId: r.custom ? null : r.productId || null,
        category: r.category,
        description: r.description.trim(),
        qty: r.qty,
        rate: r.rate,
        amount: this.amount(r),
      });
    }

    const result = await this.store.saveBill({
      date: this.date(),
      customerName: this.customerName(),
      mobile,
      address: this.address(),
      paymentMode: this.paymentMode(),
      items,
      discount: this.discountValue(),
    });

    if (!result.ok) {
      this.error.set(result.error);
      return;
    }
    this.router.navigate(['/bills', result.bill.id]);
  }
}
