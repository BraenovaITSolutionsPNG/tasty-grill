import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { RouterLink } from '@angular/router';
import { io, Socket } from 'socket.io-client';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { DashboardStats } from '../../core/models';
import { formatKina, paymentMethodLabel, formatDateTime } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';

interface Point { x: number; y: number }

@Component({
  selector: 'kai-dashboard',
  standalone: true,
  imports: [NgIf, NgFor, IconComponent, RouterLink],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <div>
        <h1 style="margin:0">Dashboard</h1>
        <span class="muted" *ngIf="updatedAt()">Updated {{ time(updatedAt()) }}</span>
      </div>
      <div class="row no-print">
        <span class="live" [class.on]="live()"><kai-icon name="dot"></kai-icon> {{ live() ? 'Live' : 'Offline' }}</span>
        <button class="btn" (click)="exportCsv()" [disabled]="!stats()"><kai-icon name="reports"></kai-icon> Export</button>
        <button class="btn" (click)="print()"><kai-icon name="bills"></kai-icon> Print</button>
        <button class="btn" (click)="load()" [disabled]="loading()"><kai-icon name="shifts"></kai-icon> Refresh</button>
      </div>
    </div>

    <p class="error no-print" *ngIf="error()">{{ error() }}</p>

    <div class="stats" *ngIf="loading()">
      <div class="kai-card stat skeleton"></div>
      <div class="kai-card stat skeleton"></div>
      <div class="kai-card stat skeleton"></div>
      <div class="kai-card stat skeleton"></div>
      <div class="kai-card stat skeleton"></div>
    </div>

    <ng-container *ngIf="!loading() && stats() as s">
      <div class="stats">
        <div class="kai-card stat">
          <div class="stat-top"><span class="stat-ico"><kai-icon name="cashup"></kai-icon></span><span class="stat-label">Today's Sales</span></div>
          <div class="stat-value">{{ money(s.todaySales) }}</div>
          <div class="delta" [class.up]="s.trend.salesDeltaPct >= 0" [class.down]="s.trend.salesDeltaPct < 0" *ngIf="s.trend.salesYesterday > 0">
            {{ s.trend.salesDeltaPct >= 0 ? '+' : '' }}{{ s.trend.salesDeltaPct }}% vs yesterday
          </div>
        </div>
        <div class="kai-card stat">
          <div class="stat-top"><span class="stat-ico"><kai-icon name="orders"></kai-icon></span><span class="stat-label">Orders Today</span></div>
          <div class="stat-value">{{ s.ordersToday }}</div>
          <div class="delta" [class.up]="s.trend.ordersDeltaPct >= 0" [class.down]="s.trend.ordersDeltaPct < 0" *ngIf="s.trend.ordersYesterday > 0">
            {{ s.trend.ordersDeltaPct >= 0 ? '+' : '' }}{{ s.trend.ordersDeltaPct }}% vs yesterday
          </div>
        </div>
        <div class="kai-card stat">
          <div class="stat-top"><span class="stat-ico"><kai-icon name="pos"></kai-icon></span><span class="stat-label">Avg Order Value</span></div>
          <div class="stat-value">{{ money(s.avgOrderValue) }}</div>
        </div>
        <div class="kai-card stat">
          <div class="stat-top"><span class="stat-ico"><kai-icon name="products"></kai-icon></span><span class="stat-label">Best Seller</span></div>
          <div class="stat-value small">{{ s.bestSeller?.name || '—' }}</div>
          <div class="muted" *ngIf="s.bestSeller">{{ s.bestSeller.qty }} sold</div>
        </div>
        <a class="kai-card stat link" [routerLink]="'/inventory'">
          <div class="stat-top"><span class="stat-ico warn"><kai-icon name="inventory"></kai-icon></span><span class="stat-label">Low Stock</span></div>
          <div class="stat-value">{{ s.lowStock.length }}</div>
        </a>
      </div>

      <div class="chips" *ngIf="s.openOrders.total">
        <span class="chip">Open <b>{{ s.openOrders.open }}</b></span>
        <span class="chip">Sent <b>{{ s.openOrders.sent_to_kitchen }}</b></span>
        <span class="chip prep">Preparing <b>{{ s.openOrders.preparing }}</b></span>
        <span class="chip ready">Ready <b>{{ s.openOrders.ready }}</b></span>
      </div>

      <div class="charts">
        <div class="kai-card chart">
          <h3>Sales — last 7 days</h3>
          <ng-container *ngIf="s.salesTrend.length; else noSales">
            <svg class="linechart" viewBox="0 0 100 100" preserveAspectRatio="none">
              <defs>
                <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#0f766e" stop-opacity="0.28" />
                  <stop offset="100%" stop-color="#0f766e" stop-opacity="0" />
                </linearGradient>
              </defs>
              <line x1="0" y1="25" x2="100" y2="25" class="grid" />
              <line x1="0" y1="50" x2="100" y2="50" class="grid" />
              <line x1="0" y1="75" x2="100" y2="75" class="grid" />
              <polygon [attr.points]="areaPoints()" fill="url(#salesGrad)" />
              <polyline [attr.points]="linePoints()" fill="none" stroke="#0f766e" stroke-width="1.5" vector-effect="non-scaling-stroke" />
              <circle *ngFor="let pt of chartData()" [attr.cx]="pt.x" [attr.cy]="pt.y" r="1.1" fill="#0f766e" />
            </svg>
            <div class="xlabels"><span *ngFor="let d of s.salesTrend">{{ d.date.slice(5) }}</span></div>
          </ng-container>
          <ng-template #noSales><p class="muted">No sales in the last 7 days.</p></ng-template>
        </div>

        <div class="kai-card chart">
          <h3>Orders — last 7 days</h3>
          <div class="bars" *ngIf="s.ordersByDay.length; else noOrders">
            <div class="bar-col" *ngFor="let d of s.ordersByDay">
              <div class="bar-val">{{ d.count }}</div>
              <div class="bar alt" [style.height.%]="pct(d.count, maxOrders)"></div>
              <div class="bar-x">{{ d.date.slice(5) }}</div>
            </div>
          </div>
          <ng-template #noOrders><p class="muted">No orders yet.</p></ng-template>
        </div>
      </div>

      <div class="charts">
        <div class="kai-card chart">
          <h3>Sales by Category</h3>
          <div class="bars" *ngIf="s.salesByCategory.length; else noCat">
            <div class="bar-col" *ngFor="let c of s.salesByCategory">
              <div class="bar-val">{{ money(c.total) }}</div>
              <div class="bar" [style.height.%]="pct(c.total, maxCategory)"></div>
              <div class="bar-x">{{ c.category }}</div>
            </div>
          </div>
          <ng-template #noCat><p class="muted">No sales yet.</p></ng-template>
        </div>

        <div class="kai-card chart">
          <h3>Busiest Hours (today)</h3>
          <div class="bars hours" *ngIf="s.hourlySales.length">
            <div class="bar-col" *ngFor="let h of s.hourlySales" [class.hot]="h.total === maxHour && h.total > 0">
              <div class="bar alt" [style.height.%]="pct(h.total, maxHour)"></div>
              <div class="bar-x">{{ h.hour % 12 === 0 ? 12 : h.hour % 12 }}{{ h.hour < 12 ? 'a' : 'p' }}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="charts">
        <div class="kai-card chart">
          <h3>Top Products</h3>
          <table class="table" *ngIf="s.topProducts.length; else none">
            <thead><tr><th class="rank">#</th><th>Product</th><th class="qty">Qty</th></tr></thead>
            <tbody>
              <tr *ngFor="let p of s.topProducts.slice(0, 8); let i = index">
                <td class="rank">{{ i + 1 }}</td><td>{{ p.name }}</td><td class="qty">{{ p.qty }}</td>
              </tr>
            </tbody>
          </table>
          <ng-template #none><p class="muted">No sales yet.</p></ng-template>
        </div>

        <div class="kai-card chart">
          <h3>Payment Split</h3>
          <table class="table" *ngIf="s.paymentSplit.length; else none2">
            <thead><tr><th>Method</th><th class="amount">Amount</th></tr></thead>
            <tbody>
              <tr *ngFor="let p of s.paymentSplit">
                <td>{{ label(p.method) }}</td>
                <td class="amount">
                  <div class="pay-bar"><div class="pay-fill" [style.width.%]="pct(p.amount, maxPayment)"></div></div>
                  <span>{{ money(p.amount) }}</span>
                </td>
              </tr>
            </tbody>
          </table>
          <ng-template #none2><p class="muted">No payments yet.</p></ng-template>
        </div>
      </div>

      <div class="kai-card chart" style="margin-bottom:16px">
        <h3>Recent Orders</h3>
        <table class="table" *ngIf="s.recentOrders.length; else noRecent">
          <thead><tr><th>Order</th><th>Type</th><th>Table</th><th>Status</th><th class="amount">Total</th><th class="amount">Time</th></tr></thead>
          <tbody>
            <tr *ngFor="let o of s.recentOrders">
              <td>#{{ o.orderNumber }}</td>
              <td>{{ o.orderType === 'dine_in' ? 'Dine-in' : 'Takeaway' }}</td>
              <td>{{ o.tableLabel || '—' }}</td>
              <td><span class="badge" [class.paid]="o.status === 'paid'" [class.cancelled]="o.status === 'cancelled'">{{ o.status }}</span></td>
              <td class="amount">{{ money(o.total) }}</td>
              <td class="amount muted">{{ dt(o.createdAt) }}</td>
            </tr>
          </tbody>
        </table>
        <ng-template #noRecent><p class="muted">No orders yet.</p></ng-template>
      </div>

      <div class="charts">
        <div class="kai-card chart">
          <h3>Today's Reservations</h3>
          <div class="list" *ngIf="s.reservationsToday.length; else noRes">
            <div class="list-row" *ngFor="let r of s.reservationsToday">
              <span class="time">{{ r.reservationTime }}</span>
              <span class="grow">{{ r.customerName }}</span>
              <span class="muted">{{ r.partySize }} pax</span>
              <span class="badge">{{ r.status }}</span>
            </div>
          </div>
          <ng-template #noRes><p class="muted">No reservations today.</p></ng-template>
        </div>

        <div class="kai-card chart">
          <h3>Staff On Shift</h3>
          <div class="list" *ngIf="s.staffOnShift.length; else noStaff">
            <div class="list-row" *ngFor="let st of s.staffOnShift">
              <span class="grow">{{ st.name || '—' }}</span>
              <span class="muted">{{ st.role }}</span>
              <span class="muted">since {{ time(st.clockIn) }}</span>
            </div>
          </div>
          <ng-template #noStaff><p class="muted">No staff clocked in.</p></ng-template>
        </div>
      </div>

      <div class="kai-card guide no-print" *ngIf="s.productCount === 0">
        <h3 style="margin-top:0">Get started</h3>
        <p class="muted">Add your menu to start taking orders.</p>
        <div class="row">
          <a class="btn btn-primary" [routerLink]="'/products'"><kai-icon name="products"></kai-icon> Add products</a>
          <a class="btn" [routerLink]="'/categories'"><kai-icon name="categories"></kai-icon> Create categories</a>
          <a class="btn" [routerLink]="'/pos'"><kai-icon name="pos"></kai-icon> Open POS</a>
        </div>
      </div>
    </ng-container>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; margin: 0 0 12px; }
    .live { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; color: var(--muted); }
    .live.on { color: var(--success); }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 16px; margin-bottom: 16px; }
    .stat { padding: 16px; display: block; }
    .stat.link { text-decoration: none; color: inherit; }
    .stat-top { display: flex; align-items: center; gap: 8px; }
    .stat-ico { width: 30px; height: 30px; border-radius: 8px; display: grid; place-items: center; background: var(--primary-soft); color: var(--primary); }
    .stat-ico.warn { background: #fef3c7; color: #b45309; }
    .stat-label { color: var(--muted); font-size: 13px; font-weight: 500; }
    .stat-value { font-size: 26px; font-weight: 700; margin-top: 10px; }
    .stat-value.small { font-size: 16px; }
    .delta { font-size: 12px; font-weight: 600; margin-top: 6px; }
    .delta.up { color: var(--success); }
    .delta.down { color: var(--danger); }
    .skeleton { height: 110px; background: linear-gradient(90deg, #eef2f7 25%, #e5ebf3 37%, #eef2f7 63%); background-size: 400% 100%; animation: shimmer 1.2s infinite; }
    @keyframes shimmer { 0% { background-position: 100% 0; } 100% { background-position: -100% 0; } }
    .chips { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 16px; }
    .chip { padding: 6px 12px; border-radius: 999px; background: var(--surface); border: 1px solid var(--border); font-size: 13px; }
    .chip b { font-weight: 700; }
    .chip.prep { border-color: #fcd34d; }
    .chip.ready { border-color: var(--success); }
    .charts { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; }
    @media (max-width: 820px) { .charts { grid-template-columns: 1fr; } }
    .chart { padding: 16px; }
    .chart h3 { margin: 0 0 12px; font-size: 15px; }
    .bars { display: flex; align-items: flex-end; gap: 8px; height: 170px; }
    .bars.hours { gap: 3px; height: 120px; }
    .bar-col { flex: 1; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; height: 100%; min-width: 0; }
    .bar { width: 100%; background: var(--primary); border-radius: 6px 6px 0 0; min-height: 2px; transition: height .3s; }
    .bar.alt { background: #0ea5e9; }
    .bar-col.hot .bar { background: #f59e0b; }
    .bar-val { font-size: 10px; color: var(--muted); margin-bottom: 2px; white-space: nowrap; }
    .bar-x { font-size: 10px; color: var(--muted); margin-top: 6px; white-space: nowrap; }
    .linechart { width: 100%; height: 160px; display: block; }
    .grid { stroke: #e2e8f0; stroke-width: 1; vector-effect: non-scaling-stroke; }
    .xlabels { display: flex; justify-content: space-between; font-size: 10px; color: var(--muted); margin-top: 6px; }
    .table .rank { width: 28px; color: var(--muted); }
    .table .qty { text-align: right; font-weight: 600; }
    .table .amount { text-align: right; white-space: nowrap; }
    .pay-bar { display: inline-block; width: 70px; height: 6px; border-radius: 999px; background: var(--bg); overflow: hidden; margin-right: 8px; vertical-align: middle; }
    .pay-fill { height: 100%; background: var(--primary); }
    .badge { padding: 2px 8px; border-radius: 999px; background: var(--bg); font-size: 12px; text-transform: capitalize; }
    .badge.paid { background: #dcfce7; color: #15803d; }
    .badge.cancelled { background: #fee2e2; color: #b91c1c; }
    .list { display: flex; flex-direction: column; }
    .list-row { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--border); font-size: 14px; }
    .list-row:last-child { border-bottom: none; }
    .list-row .time { font-weight: 600; }
    .grow { flex: 1; }
    .guide .row { gap: 10px; flex-wrap: wrap; }
  `],
})
export class DashboardComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  stats = signal<DashboardStats | null>(null);
  loading = signal(true);
  error = signal<string | null>(null);
  updatedAt = signal<Date | null>(null);
  live = signal(false);
  private socket?: Socket;

  ngOnInit(): void {
    this.load();
    this.connectRealtime();
  }

  ngOnDestroy(): void {
    this.socket?.disconnect();
  }

  private connectRealtime(): void {
    const token = this.auth.token();
    const restaurantId = this.auth.activeRestaurantId();
    if (!token || !restaurantId) return;
    this.socket = io({ auth: { token, restaurantId } });
    this.socket.on('connect', () => this.live.set(true));
    this.socket.on('disconnect', () => this.live.set(false));
    this.socket.on('order:updated', () => this.load());
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.get<DashboardStats>('/api/dashboard').subscribe({
      next: (s) => { this.stats.set(s); this.updatedAt.set(new Date()); this.loading.set(false); },
      error: (e) => { this.error.set(e?.error?.error ?? 'Failed to load dashboard'); this.loading.set(false); },
    });
  }

  money = formatKina;
  label = paymentMethodLabel;
  dt = formatDateTime;

  time(d: Date | string | null): string {
    if (!d) return '';
    return new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  print(): void { window.print(); }

  exportCsv(): void {
    const rows = this.stats()?.salesTrend ?? [];
    const csv = ['Date,Sales', ...rows.map((r) => `${r.date},${r.total}`)].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sales-${todayKey()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  get maxOrders(): number {
    return Math.max(1, ...(this.stats()?.ordersByDay.map((d) => d.count) ?? [1]));
  }
  get maxCategory(): number {
    return Math.max(1, ...(this.stats()?.salesByCategory.map((c) => c.total) ?? [1]));
  }
  get maxHour(): number {
    return Math.max(1, ...(this.stats()?.hourlySales.map((h) => h.total) ?? [1]));
  }
  get maxPayment(): number {
    return Math.max(1, ...(this.stats()?.paymentSplit.map((p) => p.amount) ?? [1]));
  }
  pct(value: number, max: number): number {
    return max > 0 ? Math.round((value / max) * 100) : 0;
  }

  chartData = computed<Point[]>(() => {
    const data = this.stats()?.salesTrend ?? [];
    const max = Math.max(1, ...data.map((d) => d.total));
    const n = data.length;
    if (n === 0) return [];
    return data.map((d, i) => ({ x: (i / (n - 1 || 1)) * 100, y: 100 - (d.total / max) * 100 }));
  });

  linePoints(): string { return this.chartData().map((p) => `${p.x},${p.y}`).join(' '); }
  areaPoints(): string { const pts = this.linePoints(); return pts ? `0,100 ${pts} 100,100` : ''; }
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}