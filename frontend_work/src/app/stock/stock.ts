import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MovementType, Product } from '../models';
import { Store } from '../store.service';

const MOVEMENT_LABEL: Record<MovementType, string> = {
  SALE: 'Sale',
  PURCHASE: 'Purchase',
  CANCEL_RETURN: 'Bill cancelled',
  ADJUSTMENT: 'Correction',
  OPENING: 'Opening stock',
};

@Component({
  selector: 'app-stock',
  imports: [DatePipe],
  templateUrl: './stock.html',
  styleUrl: './stock.css',
})
export class StockPage {
  protected readonly store = inject(Store);

  protected readonly tab = signal<'products' | 'history'>('products');
  protected readonly filterCat = signal('');
  protected readonly onlyLow = signal(false);

  // add-product form
  protected readonly newName = signal('');
  protected readonly newCategory = signal('');
  protected readonly newRate = signal('');
  protected readonly newStock = signal('');
  protected readonly newMin = signal('3');
  protected readonly formError = signal('');

  // per-product "add stock" inputs, keyed by product id
  protected readonly addQty = signal<Record<string, string>>({});

  protected readonly visible = computed(() => {
    const cat = this.filterCat();
    const low = this.onlyLow();
    return this.store
      .products()
      .filter((p) => (!cat || p.category === cat) && (!low || this.isLow(p)))
      .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  });

  protected readonly lowCount = computed(() => this.store.products().filter((p) => this.isLow(p)).length);
  protected readonly stockValue = computed(() =>
    this.store.products().reduce((s, p) => s + p.stock * p.rate, 0),
  );

  protected readonly history = computed(() => this.store.movements().slice(0, 100));

  protected val(e: Event): string {
    return (e.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected isLow(p: Product): boolean {
    return p.stock <= p.minStock;
  }

  protected label(t: MovementType): string {
    return MOVEMENT_LABEL[t];
  }

  protected setAddQty(id: string, value: string): void {
    this.addQty.update((m) => ({ ...m, [id]: value }));
  }

  protected async addStock(p: Product): Promise<void> {
    const qty = parseFloat(this.addQty()[p.id] ?? '');
    if (!(qty > 0)) return;
    const error = await this.store.addStock(p.id, qty);
    if (error) this.formError.set(error);
    else this.setAddQty(p.id, '');
  }

  protected async correct(p: Product): Promise<void> {
    const answer = prompt(`Set the exact stock count for "${p.name}"`, String(p.stock));
    if (answer === null) return;
    const n = parseFloat(answer);
    if (isNaN(n) || n < 0) return;
    const error = await this.store.setStock(p.id, n);
    if (error) alert(error);
  }

  protected async changeRate(p: Product): Promise<void> {
    const answer = prompt(`New rate (₹) for "${p.name}"`, String(p.rate));
    if (answer === null) return;
    const n = parseFloat(answer);
    if (isNaN(n) || n < 0) return;
    const error = await this.store.updateRate(p.id, n);
    if (error) alert(error);
  }

  protected async newCategoryPrompt(): Promise<void> {
    const name = prompt('New category name');
    if (name) { const error = await this.store.addCategory(name); if (error) alert(error); else this.newCategory.set(name.trim()); }
  }

  protected async addProduct(): Promise<void> {
    this.formError.set('');
    const category = this.newCategory();
    if (!category) {
      this.formError.set('Choose a category.');
      return;
    }
    const rate = parseFloat(this.newRate());
    if (isNaN(rate) || rate < 0) {
      this.formError.set('Enter a valid rate.');
      return;
    }
    const stock = parseFloat(this.newStock() || '0');
    const minStock = parseFloat(this.newMin() || '0');
    if (isNaN(stock) || stock < 0 || isNaN(minStock) || minStock < 0) {
      this.formError.set('Stock numbers must be zero or more.');
      return;
    }
    const err = await this.store.addProduct({ name: this.newName(), category, rate, stock, minStock });
    if (err) {
      this.formError.set(err);
      return;
    }
    this.newName.set('');
    this.newRate.set('');
    this.newStock.set('');
  }
}
