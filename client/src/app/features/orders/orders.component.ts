import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Order } from '../../core/models';
import { formatKina, formatDateTime, paymentMethodLabel, todayKey } from '../../core/format';

@Component({
  selector: 'kai-orders',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Orders</h1>
      <div class="row">
        <input class="input" type="date" [(ngModel)]="date" (change)="load()" />
        <button class="btn" *ngIf="date" (click)="clearDate()">All dates</button>
      </div>
    </div>
    <div class="kai-card" style="padding:8px 16px">
      <table class="table">
        <thead><tr><th>#</th><th>Date</th><th>Type</th><th>Items</th><th>Total</th><th>Status</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let o of orders()">
            <td>{{ o.orderNumber }}</td>
            <td>{{ dt(o.createdAt) }}</td>
            <td>{{ o.orderType }}</td>
            <td>{{ o.items.length }}</td>
            <td>{{ money(o.total) }}</td>
            <td><span class="badge">{{ o.status }}</span></td>
            <td><button class="btn btn-ghost" (click)="select(o)">View</button></td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="orders().length === 0">No orders for this period.</p>
    </div>

    <div class="overlay" *ngIf="selected() as o" (click)="selected.set(null)">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <h3>Order #{{ o.orderNumber }}</h3>
        <p class="muted">{{ dt(o.createdAt) }} · {{ o.orderType }}</p>
        <table class="table">
          <thead><tr><th>Item</th><th>Qty</th><th>Price</th></tr></thead>
          <tbody>
            <tr *ngFor="let it of o.items"><td>{{ it.productName }}</td><td>{{ it.quantity }}</td><td>{{ money(it.unitPrice) }}</td></tr>
          </tbody>
        </table>
        <div class="row spread total" style="margin-top:10px"><strong>Total</strong><strong>{{ money(o.total) }}</strong></div>
        <p class="muted" *ngIf="o.payments.length">Paid by {{ label(o.payments[0].method) }}</p>
        <button class="btn full" style="margin-top:12px" (click)="selected.set(null)">Close</button>
      </div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 440px; padding: 20px; }
    .total { font-size: 16px; }
    .full { width: 100%; }
    input[type=date] { width: auto; }
  `],
})
export class OrdersComponent implements OnInit {
  private api = inject(ApiService);
  orders = signal<Order[]>([]);
  selected = signal<Order | null>(null);
  date = '';
  money = formatKina;
  dt = formatDateTime;
  label = paymentMethodLabel;

  ngOnInit(): void { this.load(); }
  load(): void {
    const q = this.date ? `?date=${this.date}` : '';
    this.api.get<Order[]>(`/api/orders${q}`).subscribe((o) => this.orders.set(o));
  }
  clearDate(): void { this.date = ''; this.load(); }
  select(o: Order): void { this.selected.set(o); }
}