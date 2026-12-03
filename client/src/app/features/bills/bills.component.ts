import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { ApiService } from '../../core/api.service';
import { Order } from '../../core/models';
import { formatKina, formatDateTime, paymentMethodLabel } from '../../core/format';

@Component({
  selector: 'kai-bills',
  standalone: true,
  imports: [NgIf, NgFor],
  template: `
    <h1 style="font-size:24px">Bills</h1>
    <div class="kai-card" style="padding:8px 16px">
      <table class="table">
        <thead><tr><th>#</th><th>Date</th><th>Type</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead>
        <tbody>
          <tr *ngFor="let o of orders()">
            <td>{{ o.orderNumber }}</td>
            <td>{{ dt(o.createdAt) }}</td>
            <td>{{ o.orderType }}</td>
            <td>{{ money(o.total) }}</td>
            <td>{{ o.payments.length ? label(o.payments[0].method) : 'Unpaid' }}</td>
            <td><span class="badge">{{ o.status }}</span></td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="orders().length === 0">No bills.</p>
    </div>
  `,
  styles: [`h1 { margin-top: 0; }`],
})
export class BillsComponent implements OnInit {
  private api = inject(ApiService);
  orders = signal<Order[]>([]);
  money = formatKina;
  dt = formatDateTime;
  label = paymentMethodLabel;

  ngOnInit(): void {
    this.api.get<Order[]>('/api/orders').subscribe((o) => this.orders.set(o));
  }
}