import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { io, Socket } from 'socket.io-client';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Order } from '../../core/models';
import { formatKina } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';

type Column = 'open' | 'preparing' | 'ready';

@Component({
  selector: 'kai-kitchen',
  standalone: true,
  imports: [NgIf, NgFor, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Kitchen Display <span class="live" [class.on]="live()"><kai-icon name="dot"></kai-icon> {{ live() ? 'Live' : 'Offline' }}</span></h1>
      <button class="btn" (click)="load()">Refresh</button>
    </div>
    <div class="board">
      <div class="col" *ngFor="let col of columns">
        <h3>{{ title(col) }} <span class="muted">({{ inCol(col).length }})</span></h3>
        <div class="kai-card ticket" *ngFor="let o of inCol(col)">
          <div class="row spread"><strong>#{{ o.orderNumber }}</strong><span class="badge">{{ o.orderType }}</span></div>
          <div class="muted">#{{ o.orderNumber }} · {{ o.items.length }} items</div>
          <ul>
            <li *ngFor="let it of o.items">{{ it.quantity }}× {{ it.productName }}</li>
          </ul>
          <div class="row spread">
            <span>{{ money(o.total) }}</span>
            <button class="btn btn-primary small" *ngIf="col !== 'ready'" (click)="advance(o, col)">{{ nextLabel(col) }}</button>
            <button class="btn small" *ngIf="col === 'ready'" (click)="advance(o, 'ready')">Served</button>
          </div>
        </div>
        <p class="muted" *ngIf="inCol(col).length === 0">Empty</p>
      </div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .board { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
    @media (max-width: 800px) { .board { grid-template-columns: 1fr; } }
    .col h3 { margin: 0 0 12px; }
    .ticket { padding: 12px; margin-bottom: 12px; }
    .ticket ul { margin: 8px 0; padding-left: 18px; }
    .small { padding: 4px 10px; font-size: 12px; }
    .live { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; color: var(--muted); }
    .live.on { color: var(--success); }
  `],
})
export class KitchenComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  orders = signal<Order[]>([]);
  columns: Column[] = ['open', 'preparing', 'ready'];
  money = formatKina;
  live = signal(false);
  private socket?: Socket;

  ngOnInit(): void {
    this.load();
    this.connect();
  }

  ngOnDestroy(): void {
    this.socket?.disconnect();
  }

  private connect(): void {
    const token = this.auth.token();
    const restaurantId = this.auth.activeRestaurantId();
    if (!token || !restaurantId) return;
    this.socket = io({ auth: { token, restaurantId } });
    this.socket.on('connect', () => this.live.set(true));
    this.socket.on('disconnect', () => this.live.set(false));
    this.socket.on('order:updated', () => this.load());
  }

  load(): void { this.api.get<Order[]>('/api/kitchen').subscribe((o) => this.orders.set(o)); }

  inCol(col: Column): Order[] {
    return this.orders().filter((o) =>
      col === 'open' ? ['open', 'sent_to_kitchen'].includes(o.status)
      : col === 'preparing' ? o.status === 'preparing'
      : o.status === 'ready',
    );
  }
  title(col: Column): string { return col === 'open' ? 'New' : col === 'preparing' ? 'Preparing' : 'Ready'; }
  nextLabel(col: Column): string { return col === 'open' ? 'Start' : 'Mark ready'; }

  advance(o: Order, col: Column): void {
    const action = col === 'ready' ? 'served' : col === 'open' ? 'preparing' : 'ready';
    this.api.post(`/api/kitchen/${o.id}/advance`, { action }).subscribe({ next: () => this.load() });
  }
}