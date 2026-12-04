import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { formatKina, paymentMethodLabel, todayKey } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';

interface Report {
  range: { from: string; to: string };
  orderCount: number;
  totalSales: number;
  totalTax: number;
  totalExpenses: number;
  totalDiscounts: number;
  totalRefunds: number;
  netSales: number;
  avgOrderValue: number;
  topProducts: { name: string; qty: number; revenue: number }[];
  paymentSplit: { method: string; amount: number }[];
  dailySales: { date: string; total: number }[];
  salesByCategory: { category: string; total: number }[];
  hourlySales: { hour: number; total: number }[];
  expensesByCategory: Record<string, number>;
  comparison: { prevSales: number; prevOrders: number; salesDeltaPct: number; ordersDeltaPct: number };
}

@Component({
  selector: 'kai-reports',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Reports</h1>
      <div class="row no-print">
        <button class="btn" (click)="exportCsv()" [disabled]="!report()"><kai-icon name="reports"></kai-icon> Export</button>
        <button class="btn" (click)="print()" [disabled]="!report()"><kai-icon name="bills"></kai-icon> Print</button>
      </div>
    </div>

    <div class="toolbar no-print">
      <div class="row range-btns">
        <button class="tab" (click)="setRange('today')">Today</button>
        <button class="tab" (click)="setRange('7')">7 days</button>
        <button class="tab" (click)="setRange('30')">30 days</button>
        <button class="tab" (click)="setRange('month')">This month</button>
      </div>
      <div class="row">
        <input class="input" type="date" [(ngModel)]="from" />
        <input class="input" type="date" [(ngModel)]="to" />
        <button class="btn btn-primary" (click)="load()" [disabled]="loading()">{{ loading() ? 'Running…' : 'Run' }}</button>
      </div>
    </div>

    <p class="error no-print" *ngIf="error()">{{ error() }}</p>

    <div class="stats" *ngIf="report() as r">
      <div class="kai-card stat"><div class="stat-label">Orders</div><div class="stat-value">{{ r.orderCount }}</div>
        <div class="delta" [class.up]="r.comparison.ordersDeltaPct >= 0" [class.down]="r.comparison.ordersDeltaPct < 0">{{ r.comparison.ordersDeltaPct >= 0 ? '+' : '' }}{{ r.comparison.ordersDeltaPct }}%</div></div>
      <div class="kai-card stat"><div class="stat-label">Total Sales</div><div class="stat-value">{{ money(r.totalSales) }}</div>
        <div class="delta" [class.up]="r.comparison.salesDeltaPct >= 0" [class.down]="r.comparison.salesDeltaPct < 0">{{ r.comparison.salesDeltaPct >= 0 ? '+' : '' }}{{ r.comparison.salesDeltaPct }}%</div></div>
      <div class="kai-card stat"><div class="stat-label">Avg Order Value</div><div class="stat-value">{{ money(r.avgOrderValue) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Tax</div><div class="stat-value">{{ money(r.totalTax) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Discounts</div><div class="stat-value">{{ money(r.totalDiscounts) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Refunds</div><div class="stat-value">{{ money(r.totalRefunds) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Expenses</div><div class="stat-value">{{ money(r.totalExpenses) }}</div></div>
      <div class="kai-card stat net"><div class="stat-label">Net Sales</div><div class="stat-value">{{ money(r.netSales) }}</div></div>
    </div>

    <div class="charts" *ngIf="report() as r">
      <div class="kai-card chart">
        <h3>Daily Sales</h3>
        <svg class="linechart" viewBox="0 0 100 100" preserveAspectRatio="none" *ngIf="r.dailySales.length; else noDaily">
          <defs><linearGradient id="repGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0f766e" stop-opacity="0.28"/><stop offset="100%" stop-color="#0f766e" stop-opacity="0"/></linearGradient></defs>
          <polygon [attr.points]="areaPoints(r.dailySales)" fill="url(#repGrad)" />
          <polyline [attr.points]="linePoints(r.dailySales)" fill="none" stroke="#0f766e" stroke-width="1.5" vector-effect="non-scaling-stroke" />
        </svg>
        <div class="xlabels" *ngIf="r.dailySales.length"><span *ngFor="let d of r.dailySales">{{ d.date.slice(5) }}</span></div>
        <ng-template #noDaily><p class="muted">No sales in this period.</p></ng-template>
      </div>

      <div class="kai-card chart">
        <h3>Sales by Category</h3>
        <div class="bars" *ngIf="r.salesByCategory.length; else noCat">
          <div class="bar-col" *ngFor="let c of r.salesByCategory">
            <div class="bar-val">{{ money(c.total) }}</div>
            <div class="bar" [style.height.%]="pct(c.total, maxCategory(r))"></div>
            <div class="bar-x">{{ c.category }}</div>
          </div>
        </div>
        <ng-template #noCat><p class="muted">No sales yet.</p></ng-template>
      </div>
    </div>

    <div class="charts" *ngIf="report() as r">
      <div class="kai-card chart">
        <h3>Hourly Sales</h3>
        <div class="bars hours">
          <div class="bar-col" *ngFor="let h of r.hourlySales" [class.hot]="h.total === maxHour(r) && h.total > 0">
            <div class="bar alt" [style.height.%]="pct(h.total, maxHour(r))"></div>
            <div class="bar-x">{{ h.hour % 12 === 0 ? 12 : h.hour % 12 }}{{ h.hour < 12 ? 'a' : 'p' }}</div>
          </div>
        </div>
      </div>

      <div class="kai-card chart">
        <h3>Payment Split</h3>
        <table class="table" *ngIf="r.paymentSplit.length; else none">
          <thead><tr><th>Method</th><th class="amount">Amount</th></tr></thead>
          <tbody><tr *ngFor="let p of r.paymentSplit"><td>{{ mlabel(p.method) }}</td><td class="amount">{{ money(p.amount) }}</td></tr></tbody>
        </table>
        <ng-template #none><p class="muted">No payments yet.</p></ng-template>
      </div>
    </div>

    <div class="charts" *ngIf="report() as r">
      <div class="kai-card chart">
        <h3>Top Products</h3>
        <table class="table" *ngIf="r.topProducts.length; else none2">
          <thead><tr><th>Product</th><th class="qty">Qty</th><th class="amount">Revenue</th></tr></thead>
          <tbody><tr *ngFor="let p of r.topProducts"><td>{{ p.name }}</td><td class="qty">{{ p.qty }}</td><td class="amount">{{ money(p.revenue) }}</td></tr></tbody>
        </table>
        <ng-template #none2><p class="muted">No sales yet.</p></ng-template>
      </div>

      <div class="kai-card chart">
        <h3>Expenses by Category</h3>
        <table class="table" *ngIf="expenseRows(r).length; else none3">
          <thead><tr><th>Category</th><th class="amount">Amount</th></tr></thead>
          <tbody><tr *ngFor="let e of expenseRows(r)"><td>{{ e.category }}</td><td class="amount">{{ money(e.amount) }}</td></tr></tbody>
        </table>
        <ng-template #none3><p class="muted">No expenses.</p></ng-template>
      </div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .toolbar { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; align-items: center; margin-bottom: 16px; }
    .range-btns { gap: 8px; flex-wrap: wrap; }
    .tab { padding: 8px 14px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-weight: 600; color: var(--text); cursor: pointer; }
    .tab:hover { border-color: var(--primary); color: var(--primary); }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 16px; margin-bottom: 16px; }
    .stat { padding: 16px; }
    .stat.net { background: var(--primary-soft); }
    .stat-label { color: var(--muted); font-size: 13px; }
    .stat-value { font-size: 22px; font-weight: 700; margin-top: 6px; }
    .delta { font-size: 12px; font-weight: 600; margin-top: 4px; }
    .delta.up { color: var(--success); }
    .delta.down { color: var(--danger); }
    .charts { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; }
    @media (max-width: 820px) { .charts { grid-template-columns: 1fr; } }
    .chart { padding: 16px; }
    .chart h3 { margin: 0 0 12px; font-size: 15px; }
    .linechart { width: 100%; height: 160px; display: block; }
    .xlabels { display: flex; justify-content: space-between; font-size: 10px; color: var(--muted); margin-top: 6px; }
    .bars { display: flex; align-items: flex-end; gap: 8px; height: 170px; }
    .bars.hours { gap: 3px; height: 120px; }
    .bar-col { flex: 1; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; height: 100%; min-width: 0; }
    .bar { width: 100%; background: var(--primary); border-radius: 6px 6px 0 0; min-height: 2px; transition: height .3s; }
    .bar.alt { background: #0ea5e9; }
    .bar-col.hot .bar { background: #f59e0b; }
    .bar-val { font-size: 10px; color: var(--muted); margin-bottom: 2px; white-space: nowrap; }
    .bar-x { font-size: 10px; color: var(--muted); margin-top: 6px; white-space: nowrap; }
    .table .amount { text-align: right; white-space: nowrap; }
    .table .qty { text-align: right; font-weight: 600; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    input[type=date] { width: auto; }
    .muted { color: var(--muted); }
  `],
})
export class ReportsComponent implements OnInit {
  private api = inject(ApiService);
  report = signal<Report | null>(null);
  loading = signal(false);
  error = signal<string | null>(null);
  money = formatKina;
  label = paymentMethodLabel;
  mlabel(method: string): string { return paymentMethodLabel(method as never); }

  from = todayKey(new Date(Date.now() - 29 * 86400000));
  to = todayKey();

  ngOnInit(): void { this.load(); }

  setRange(r: 'today' | '7' | '30' | 'month'): void {
    const now = new Date();
    if (r === 'today') this.from = todayKey(now);
    else if (r === '7') this.from = todayKey(new Date(now.getTime() - 6 * 86400000));
    else if (r === '30') this.from = todayKey(new Date(now.getTime() - 29 * 86400000));
    else this.from = todayKey(new Date(now.getFullYear(), now.getMonth(), 1));
    this.to = todayKey(now);
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.get<Report>(`/api/reports?from=${this.from}&to=${this.to}`).subscribe({
      next: (r) => { this.report.set(r); this.loading.set(false); },
      error: (e) => { this.error.set(e?.error?.error ?? 'Failed to load report'); this.loading.set(false); },
    });
  }

  expenseRows(r: Report): { category: string; amount: number }[] {
    return Object.entries(r.expensesByCategory).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);
  }

  maxCategory(r: Report): number { return Math.max(1, ...r.salesByCategory.map((c) => c.total)); }
  maxHour(r: Report): number { return Math.max(1, ...r.hourlySales.map((h) => h.total)); }
  pct(value: number, max: number): number { return max > 0 ? Math.round((value / max) * 100) : 0; }

  private points(data: { total: number }[]): { x: number; y: number }[] {
    const max = Math.max(1, ...data.map((d) => d.total));
    const n = data.length;
    if (!n) return [];
    return data.map((d, i) => ({ x: (i / (n - 1 || 1)) * 100, y: 100 - (d.total / max) * 100 }));
  }
  linePoints(data: { total: number }[]): string { return this.points(data).map((p) => `${p.x},${p.y}`).join(' '); }
  areaPoints(data: { total: number }[]): string { const pts = this.linePoints(data); return pts ? `0,100 ${pts} 100,100` : ''; }

  print(): void { window.print(); }

  exportCsv(): void {
    const r = this.report();
    if (!r) return;
    const rows = [
      ['Report', `${this.from} to ${this.to}`],
      ['Orders', r.orderCount],
      ['Total Sales', r.totalSales],
      ['Tax', r.totalTax],
      ['Discounts', r.totalDiscounts],
      ['Refunds', r.totalRefunds],
      ['Expenses', r.totalExpenses],
      ['Net Sales', r.netSales],
      ['Avg Order Value', r.avgOrderValue],
      [],
      ['Daily Sales'],
      ['Date', 'Total'],
      ...r.dailySales.map((d) => [d.date, d.total]),
      [],
      ['Sales by Category'],
      ['Category', 'Total'],
      ...r.salesByCategory.map((c) => [c.category, c.total]),
    ];
    const csv = rows.map((row) => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `report-${this.from}-to-${this.to}.csv`; a.click();
    URL.revokeObjectURL(url);
  }
}