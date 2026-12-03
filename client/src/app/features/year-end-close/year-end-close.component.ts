import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { formatKina } from '../../core/format';

interface YearEnd {
  year: number;
  orderCount: number;
  totalSales: number;
  totalTax: number;
  totalExpenses: number;
  netSales: number;
  cashupCount: number;
}

@Component({
  selector: 'kai-year-end-close',
  standalone: true,
  imports: [NgIf, FormsModule],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Year-End Close</h1>
      <div class="row">
        <input class="input" type="number" [(ngModel)]="year" style="max-width:120px" />
        <button class="btn btn-primary" (click)="load()">View</button>
      </div>
    </div>
    <div class="stats" *ngIf="data() as d">
      <div class="kai-card stat"><div class="stat-label">Orders</div><div class="stat-value">{{ d.orderCount }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Total Sales</div><div class="stat-value">{{ money(d.totalSales) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Tax</div><div class="stat-value">{{ money(d.totalTax) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Expenses</div><div class="stat-value">{{ money(d.totalExpenses) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Net Sales</div><div class="stat-value">{{ money(d.netSales) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Cashups</div><div class="stat-value">{{ d.cashupCount }}</div></div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 16px; }
    .stat { padding: 16px; }
    .stat-label { color: var(--muted); font-size: 13px; }
    .stat-value { font-size: 22px; font-weight: 700; margin-top: 6px; }
    input[type=number] { max-width: 120px; }
  `],
})
export class YearEndCloseComponent implements OnInit {
  private api = inject(ApiService);
  data = signal<YearEnd | null>(null);
  year = new Date().getFullYear();
  money = formatKina;

  ngOnInit(): void { this.load(); }
  load(): void {
    this.api.get<YearEnd>(`/api/year-end-close?year=${this.year}`).subscribe((d) => this.data.set(d));
  }
}