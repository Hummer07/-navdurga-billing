import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { amountInWords } from '../amount-words';
import { Store } from '../store.service';

@Component({
  selector: 'app-bill-view',
  imports: [RouterLink, DatePipe],
  templateUrl: './bill-view.html',
  styleUrl: './bill-view.css',
})
export class BillView {
  protected readonly store = inject(Store);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  private readonly loadedBill = signal<import('../models').Bill | undefined>(undefined);
  protected readonly bill = computed(() => this.loadedBill() ?? this.store.bills().find((b) => b.id === this.id));

  constructor() {
    void this.store.fetchBill(this.id).then(b => this.loadedBill.set(b)).catch(e => console.error('Could not load bill', e));
  }
  protected readonly words = computed(() => amountInWords(this.bill()?.grandTotal ?? 0));

  protected readonly whatsappLink = computed(() => {
    const b = this.bill();
    if (!b) return '';
    const lines = [
      `*Navdurga Vastralaya* - Cash Memo ${b.billNo}`,
      `Date: ${b.date}`,
      ...b.items.map((i) => `${i.description} x ${i.qty} = Rs ${i.amount.toFixed(2)}`),
      b.discount ? `Discount: Rs ${b.discount.toFixed(2)}` : '',
      `*Total: Rs ${b.grandTotal.toFixed(2)}*`,
      'Thank you for shopping with us!',
    ].filter(Boolean);
    const phone = /^\d{10}$/.test(b.mobile) ? '91' + b.mobile : '';
    return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
  });

  protected print(): void {
    window.print();
  }

  protected async cancel(): Promise<void> {
    const b = this.bill();
    if (!b) return;
    if (confirm(`Cancel bill ${b.billNo}? Stock for its items will be added back.`)) {
      const error = await this.store.cancelBill(b.id);
      if (error) alert(error);
      else this.loadedBill.set(await this.store.fetchBill(b.id));
    }
  }
}
