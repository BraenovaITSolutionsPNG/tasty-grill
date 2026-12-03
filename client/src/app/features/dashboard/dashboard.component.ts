import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor, DecimalPipe } from '@angular/common';
import { ApiService } from '../../core/api.service';
import { DashboardStats } from '../../core/models';
import { formatKina, paymentMethodLabel } from '../../core/format';
import type { PaymentMethod } from '../../core/models';

@Component({
  selector: 'kai-dashboard',
  standalone: true,
  imports: [NgIf, NgFor, DecimalPipe],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Dashboard</h1>
      <span class="muted">Today's overview</span>
    </div>

    <div class="stats" *ngIf="stats() as s">
      <div class="kai-card stat">
        <div class="stat-label">Today's Sales</div>
        <div class="stat-value">{{ money(s.todaySales) }}</div>
      </div>
      <div class="kai-card stat">
        <div class="stat-label">Orders Today</div>
        <div class="stat-value">{{ s.ordersToday }}</div>
      </div>
      <div class="kai-card stat">
        <div class="stat-label">Avg Order Value</div>
        <div class="stat-value">{{ money(s.avgOrderValue) }}</div>
      </div>
      <div class="kai-card stat">
        <div class="stat-label">Best Seller</div>
        <div class="stat-value small">{{ s.bestSeller?.name || '—' }}</div>
        <div class="muted" *ngIf="s.bestSeller">{{ s.bestSeller.qty }} sold</div>
      </div>
      <div class="kai-card stat">
        <div class="stat-label">Low Stock</div>
        <div class="stat-value">{{ s.lowStock.length }}</div>
      </div>
    </div>

    <div class="charts">
      <div class="kai-card chart">
        <h3>Sales — last 7 days</h3>
        <svg class="linechart" viewBox="0 0 100 100" preserveAspectRatio="none" *ngIf="stats()?.salesTrend?.length">
          <polygon [attr.points]="areaPoints()" fill="rgba(15,118,110,0.12)" />
          <polyline [attr.points]="linePoints()" fill="none" stroke="#0f766e" stroke-width="1.5" vector-effect="non-scaling-stroke" />
        </svg>
        <div class="xlabels">
          <span *ngFor="let d of stats()?.salesTrend">{{ d.date.slice(5) }}</span>
        </div>
      </div>
      <div class="kai-card chart">
        <h3>Orders — last 7 days</h3>
        <div class="bars">
          <div class="bar-col" *ngFor="let d of stats()?.ordersByDay">
            <div class="bar alt" [style.height.%]="pct(d.count, maxOrders)"></div>
            <div class="bar-x">{{ d.date.slice(5) }}</div>
          </div>
        </div>
      </div>
    </div>

    <div class="charts">
      <div class="kai-card chart">
        <h3>Top Products</h3>
        <table class="table" *ngIf="stats()?.topProducts?.length; else none">
          <thead><tr><th>Product</th><th>Qty</th></tr></thead>
          <tbody>
            <tr *ngFor="let p of stats()!.topProducts.slice(0, 8)">
              <td>{{ p.name }}</td><td>{{ p.qty }}</td>
            </tr>
          </tbody>
        </table>
        <ng-template #none><p class="muted">No sales yet.</p></ng-template>
      </div>
      <div class="kai-card chart">
        <h3>Payment Split</h3>
        <table class="table" *ngIf="stats()?.paymentSplit?.length; else none2">
          <thead><tr><th>Method</th><th>Amount</th></tr></thead>
          <tbody>
            <tr *ngFor="let p of stats()!.paymentSplit">
              <td>{{ label(p.method) }}</td><td>{{ money(p.amount) }}</td>
            </tr>
          </tbody>
        </table>
        <ng-template #none2><p class="muted">No payments yet.</p></ng-template>
      </div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 16px; margin-bottom: 16px; }
    .stat { padding: 16px; }
    .stat-label { color: var(--muted); font-size: 13px; font-weight: 500; }
    .stat-value { font-size: 26px; font-weight: 700; margin-top: 6px; }
    .stat-value.small { font-size: 16px; }
    .charts { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; }
    @media (max-width: 820px) { .charts { grid-template-columns: 1fr; } }
    .chart { padding: 16px; }
    .chart h3 { margin: 0 0 12px; font-size: 15px; }
    .bars { display: flex; align-items: flex-end; gap: 8px; height: 160px; }
    .bar-col { flex: 1; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; height: 100%; }
    .bar { width: 100%; background: var(--primary); border-radius: 6px 6px 0 0; min-height: 2px; transition: height .3s; }
    .bar.alt { background: #0ea5e9; }
    .bar-x { font-size: 10px; color: var(--muted); margin-top: 6px; }
    .linechart { width: 100%; height: 160px; display: block; }
    .xlabels { display: flex; justify-content: space-between; font-size: 10px; color: var(--muted); margin-top: 6px; }
  `],
})
export class DashboardComponent implements OnInit {
  private api = inject(ApiService);
  stats = signal<DashboardStats | null>(null);

  ngOnInit(): void {
    this.api.get<DashboardStats>('/api/dashboard').subscribe({
      next: (s) => this.stats.set(s),
    });
  }

  money = formatKina;
  label = paymentMethodLabel;

  get maxSales(): number {
    return Math.max(1, ...(this.stats()?.salesTrend.map((d) => d.total) ?? [1]));
  }
  get maxOrders(): number {
    return Math.max(1, ...(this.stats()?.ordersByDay.map((d) => d.count) ?? [1]));
  }
  pct(value: number, max: number): number {
    return max > 0 ? Math.round((value / max) * 100) : 0;
  }

  private chartPoints(): string {
    const data = this.stats()?.salesTrend ?? [];
    const max = this.maxSales;
    const n = data.length;
    if (n === 0) return '';
    return data
      .map((d, i) => `${(i / (n - 1 || 1)) * 100},${100 - (d.total / max) * 100}`)
      .join(' ');
  }
  linePoints(): string {
    return this.chartPoints();
  }
  areaPoints(): string {
    const pts = this.chartPoints();
    return pts ? `0,100 ${pts} 100,100` : '';
  }
}