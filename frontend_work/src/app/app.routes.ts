import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'new' },
  { path: 'new', loadComponent: () => import('./new-bill/new-bill').then((m) => m.NewBill) },
  { path: 'bills', loadComponent: () => import('./bills/bill-list').then((m) => m.BillList) },
  { path: 'bills/:id', loadComponent: () => import('./bills/bill-view').then((m) => m.BillView) },
  { path: 'stock', loadComponent: () => import('./stock/stock').then((m) => m.StockPage) },
  { path: '**', redirectTo: 'new' },
];
