import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { formatKina, paymentMethodLabel } from '../../core/format';
import { todayKey } from '../../core/format';

interface Report {
  range: { from: string; to: string };
  orderCount: number;
  totalSales: number;
  totalTax: number;
  totalExpenses: number;
  netSales: number;
  avgOrderValue: number;
  topProducts: { name: string; qty: number; revenue: number }[];
  paymentSplit: { method: string; amount: number }[];
  dailySales: { date: string; total: number }[];
  expensesByCategory: Record<string, number>;
}

@Component({
  selector: 'kai-reports',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Reports</h1>
      <div class="row">
        <input class="input" type="date" [(ngModel)]="from" />
        <input class="input" type="date" [(ngModel)]="to" />
        <button class="btn btn-primary" (click)="load()">Run</button>
      </div>
    </div>
    <div class="stats" *ngIf="report() as r">
      <div class="kai-card stat"><div class="stat-label">Orders</div><div class="stat-value">{{ r.orderCount }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Total Sales</div><div class="stat-value">{{ money(r.totalSales) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Tax</div><div class="stat-value">{{ money(r.totalTax) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Expenses</div><div class="stat-value">{{ money(r.totalExpenses) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Net Sales</div><div class="stat-value">{{ money(r.netSales) }}</div></div>
    </div>
    <div class="charts" *ngIf="report() as r">
      <div class="kai-card chart">
        <h3>Top Products</h3>
        <table class="table"><thead><tr><th>Product</th><th>Qty</th><th>Revenue</th></tr></thead>
          <tbody><tr *ngFor="let p of r.topProducts"><td>{{ p.name }}</td><td>{{ p.qty }}</td><td>{{ money(p.revenue) }}</td></tr></tbody>
        </table>
      </div>
      <div class="kai-card chart">
        <h3>Payment Split</h3>
        <table class="table"><thead><tr><th>Method</th><th>Amount</th></tr></thead>
          <tbody><tr *ngFor="let p of r.paymentSplit"><td>{{ label(p.method) }}</td><td>{{ money(p.amount) }}</td></tr></tbody>
        </table>
      </div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 16px; margin-bottom: 16px; }
    .stat { padding: 16px; }
    .stat-label { color: var(--muted); font-size: 13px; }
    .stat-value { font-size: 22px; font-weight: 700; margin-top: 6px; }
    .charts { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .chart { padding: 16px; }
    input[type=date] { width: auto; }
  `],
})
export class ReportsComponent implements OnInit {
  private api = inject(ApiService);
  report = signal<Report | null>(null);
  money = formatKina;
  label = paymentMethodLabel;

  from = todayKey(new Date(Date.now() - 29 * 86400000));
  to = todayKey();

  ngOnInit(): void { this.load(); }
  load(): void {
    this.api.get<Report>(`/api/reports?from=${this.from}&to=${this.to}`).subscribe((r) => this.report.set(r));
  }
}