import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Store } from '../store.service';

@Component({
  selector: 'app-bill-list',
  imports: [RouterLink, DatePipe],
  templateUrl: './bill-list.html',
  styleUrl: './bill-list.css',
})
export class BillList {
  protected readonly store = inject(Store);

  protected readonly query = signal('');
  protected readonly dateFilter = signal('');

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const d = this.dateFilter();
    return this.store.bills().filter((b) => {
      if (d && b.date !== d) return false;
      if (!q) return true;
      return (
        b.billNo.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.mobile.includes(q)
      );
    });
  });

  /** Sum of non-cancelled bills in the current result set. */
  protected readonly total = computed(() =>
    this.filtered()
      .filter((b) => b.status === 'ACTIVE')
      .reduce((s, b) => s + b.grandTotal, 0),
  );

  protected val(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }

  protected async search(): Promise<void> {
    try { await this.store.searchBills(this.query(), this.dateFilter()); }
    catch (e) { console.error('Bill search failed', e); }
  }
}
