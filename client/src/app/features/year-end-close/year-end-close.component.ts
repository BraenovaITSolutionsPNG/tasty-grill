import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { formatKina } from '../../core/format';
import { DialogService } from '../../shared/dialog.service';
import { IconComponent } from '../../shared/icon.component';

interface YearEnd {
  year: number;
  orderCount: number;
  totalSales: number;
  totalTax: number;
  totalExpenses: number;
  totalDiscounts: number;
  totalRefunds: number;
  totalDelivery: number;
  netSales: number;
  avgOrderValue: number;
  cashupCount: number;
  cashups?: { id: string; closedAt: string; netSales: number }[];
  months: { month: number; sales: number; orders: number }[];
  bestMonth: { month: number; sales: number } | null;
  locked: boolean;
  lockedAt: string | null;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

@Component({
  selector: 'kai-year-end-close',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent, DatePipe],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Year-End Close</h1>
      <div class="row">
        <button class="btn" (click)="shift(-1)"><kai-icon name="shifts"></kai-icon></button>
        <input class="input" type="number" [(ngModel)]="year" style="max-width:110px" />
        <button class="btn" (click)="shift(1)"><kai-icon name="shifts"></kai-icon></button>
        <button class="btn" (click)="load()">View</button>
        <button class="btn" (click)="exportCsv()" [disabled]="!data()"><kai-icon name="reports"></kai-icon></button>
        <button class="btn" (click)="print()" [disabled]="!data()"><kai-icon name="bills"></kai-icon></button>
      </div>
    </div>

    <p class="error" *ngIf="error()">{{ error() }}</p>

    <div class="stats" *ngIf="data() as d">
      <div class="kai-card stat"><div class="stat-label">Orders</div><div class="stat-value">{{ d.orderCount }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Total Sales</div><div class="stat-value">{{ money(d.totalSales) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Avg Order</div><div class="stat-value">{{ money(d.avgOrderValue) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Tax</div><div class="stat-value">{{ money(d.totalTax) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Discounts</div><div class="stat-value">{{ money(d.totalDiscounts) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Refunds</div><div class="stat-value">{{ money(d.totalRefunds) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Delivery</div><div class="stat-value">{{ money(d.totalDelivery) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Expenses</div><div class="stat-value">{{ money(d.totalExpenses) }}</div></div>
      <div class="kai-card stat net"><div class="stat-label">Net Sales</div><div class="stat-value">{{ money(d.netSales) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Cashups</div><div class="stat-value">{{ d.cashupCount }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Best Month</div><div class="stat-value small">{{ d.bestMonth ? MONTHS[d.bestMonth.month - 1] : '—' }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Status</div><div class="stat-value small">{{ d.locked ? 'Locked' : 'Open' }}</div></div>
    </div>

    <div class="charts" *ngIf="data() as d">
      <div class="kai-card chart">
        <h3>Monthly Sales</h3>
        <div class="bars">
          <div class="bar-col" *ngFor="let m of d.months">
            <div class="bar-val">{{ money(m.sales) }}</div>
            <div class="bar" [style.height.%]="pct(m.sales, maxMonth(d))"></div>
            <div class="bar-x">{{ MONTHS[m.month - 1] }}</div>
          </div>
        </div>
      </div>
      <div class="kai-card chart">
        <h3>Cashups</h3>
        <table class="table" *ngIf="d.cashups?.length; else none">
          <thead><tr><th>Closed</th><th class="amount">Net</th></tr></thead>
          <tbody><tr *ngFor="let c of d.cashups"><td>{{ c.closedAt | date:'medium' }}</td><td class="amount">{{ money(c.netSales) }}</td></tr></tbody>
        </table>
        <ng-template #none><p class="muted">No cashups.</p></ng-template>
      </div>
    </div>

    <div class="row no-print" style="margin-top:16px" *ngIf="data() as d">
      <button class="btn" *ngIf="!d.locked" (click)="lock(d)"><kai-icon name="check"></kai-icon> Lock year</button>
      <button class="btn btn-danger" *ngIf="d.locked" (click)="unlock(d)">Unlock year</button>
      <span class="muted small" *ngIf="d.locked && d.lockedAt">Locked {{ d.lockedAt | date:'medium' }}</span>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 16px; margin-bottom: 16px; }
    .stat { padding: 16px; }
    .stat.net { background: var(--primary-soft); }
    .stat-label { color: var(--muted); font-size: 13px; }
    .stat-value { font-size: 22px; font-weight: 700; margin-top: 6px; }
    .stat-value.small { font-size: 15px; }
    .charts { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; }
    @media (max-width: 820px) { .charts { grid-template-columns: 1fr; } }
    .chart { padding: 16px; }
    .chart h3 { margin: 0 0 12px; font-size: 15px; }
    .bars { display: flex; align-items: flex-end; gap: 6px; height: 180px; }
    .bar-col { flex: 1; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; height: 100%; min-width: 0; }
    .bar { width: 100%; background: var(--primary); border-radius: 6px 6px 0 0; min-height: 2px; }
    .bar-val { font-size: 9px; color: var(--muted); margin-bottom: 2px; white-space: nowrap; }
    .bar-x { font-size: 10px; color: var(--muted); margin-top: 6px; }
    .table .amount { text-align: right; white-space: nowrap; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .btn-danger { background: var(--danger); color: #fff; border-color: var(--danger); }
    .small { font-size: 12px; }
    input[type=number] { max-width: 110px; }
  `],
})
export class YearEndCloseComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  data = signal<YearEnd | null>(null);
  error = signal<string | null>(null);
  year = new Date().getFullYear();
  money = formatKina;
  MONTHS = MONTHS;

  ngOnInit(): void { this.load(); }
  shift(d: number): void { this.year += d; this.load(); }

  load(): void {
    this.error.set(null);
    this.api.get<YearEnd>(`/api/year-end-close?year=${this.year}`).subscribe({
      next: (d) => this.data.set(d),
      error: (e) => this.error.set(e?.error?.error ?? 'Failed'),
    });
  }

  maxMonth(d: YearEnd): number { return Math.max(1, ...d.months.map((m) => m.sales)); }
  pct(v: number, max: number): number { return max > 0 ? Math.round((v / max) * 100) : 0; }

  async lock(d: YearEnd): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Lock year', message: `Lock ${d.year}? This marks the year as closed.`, danger: true }))) return;
    this.api.post('/api/year-end-close/lock', { year: d.year }).subscribe({ next: () => this.load(), error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }
  async unlock(d: YearEnd): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Unlock year', message: `Unlock ${d.year}?`, danger: true }))) return;
    this.api.post('/api/year-end-close/unlock', { year: d.year }).subscribe({ next: () => this.load(), error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }

  print(): void { window.print(); }

  exportCsv(): void {
    const d = this.data();
    if (!d) return;
    const rows = [
      ['Year', d.year],
      ['Orders', d.orderCount],
      ['Total Sales', d.totalSales],
      ['Avg Order', d.avgOrderValue],
      ['Tax', d.totalTax],
      ['Discounts', d.totalDiscounts],
      ['Refunds', d.totalRefunds],
      ['Delivery', d.totalDelivery],
      ['Expenses', d.totalExpenses],
      ['Net Sales', d.netSales],
      ['Cashups', d.cashupCount],
      [],
      ['Month', 'Sales', 'Orders'],
      ...d.months.map((m) => [MONTHS[m.month - 1], m.sales, m.orders]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `year-end-${d.year}.csv`; a.click();
    URL.revokeObjectURL(url);
  }
}