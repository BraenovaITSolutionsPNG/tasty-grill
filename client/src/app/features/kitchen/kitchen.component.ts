import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { io, Socket } from 'socket.io-client';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Order, DiningTable, OrderItem } from '../../core/models';
import { formatKina } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';
import { DialogService } from '../../shared/dialog.service';

type Column = 'open' | 'preparing' | 'ready';
const COLS: Column[] = ['open', 'preparing', 'ready'];
const COL_INDEX: Record<Column, number> = { open: 0, preparing: 1, ready: 2 };

@Component({
  selector: 'kai-kitchen',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="kds">
      <div class="kds-head no-print">
        <h1 style="margin:0">Kitchen Display <span class="live" [class.on]="live()"><kai-icon name="dot"></kai-icon> {{ live() ? 'Live' : 'Offline' }}</span></h1>
        <div class="row">
          <select class="select type-filter" [ngModel]="typeFilter()" (ngModelChange)="typeFilter.set($event)">
            <option value="all">All types</option>
            <option value="dine_in">Dine-in</option>
            <option value="takeaway">Takeaway</option>
            <option value="delivery">Delivery</option>
          </select>
          <button class="btn" (click)="toggleFullscreen()"><kai-icon name="tables"></kai-icon></button>
          <button class="btn" (click)="load()">Refresh</button>
        </div>
      </div>

      <p class="err no-print" *ngIf="error()">{{ error() }}</p>

      <div class="board" *ngIf="!loading(); else loadTpl">
        <div class="col" *ngFor="let col of columns"
             (dragover)="$event.preventDefault()" (drop)="onDrop(col, $event)">
          <h3>{{ title(col) }} <span class="count">{{ inCol(col).length }}</span></h3>
          <div class="kai-card ticket" *ngFor="let o of inCol(col)"
               [class.rush]="o.isRush" [class.aging]="waitMin(o) >= 20" [class.warn]="waitMin(o) >= 10 && waitMin(o) < 20"
               draggable="true" (dragstart)="onDragStart(o, $event)">
            <div class="row spread">
              <strong>#{{ o.orderNumber }}</strong>
              <span class="badge type-{{ o.orderType }}">{{ typeShort(o.orderType) }}</span>
            </div>
            <div class="meta">
              <span>{{ tableLabel(o.tableId) }}</span>
              <span class="dot">·</span>
              <span>{{ o.customerName || (o.orderType === 'dine_in' ? 'Dine-in' : o.orderType) }}</span>
              <span class="timer">{{ waitMin(o) }}m</span>
            </div>

            <ul class="items">
              <li *ngFor="let it of o.items" [class.done]="it.status === 'ready'">
                <span class="q">{{ it.quantity }}×</span> {{ it.productName }}
                <button class="item-bump no-print" *ngIf="it.status !== 'ready'" (click)="bumpItem(o, it)" title="Mark item ready">✓</button>
                <span class="istatus" *ngIf="it.status === 'ready'">ready</span>
              </li>
            </ul>
            <div class="notes" *ngIf="o.customerNotes"><kai-icon name="bills"></kai-icon> {{ o.customerNotes }}</div>

            <div class="row spread actions no-print">
              <button class="btn small rush-btn" [class.on]="o.isRush" (click)="toggleRush(o)">{{ o.isRush ? 'Rush' : 'Rush?' }}</button>
              <div class="row">
                <button class="btn small" *ngIf="col !== 'open'" (click)="recall(o)">Recall</button>
                <button class="btn btn-primary small" *ngIf="col === 'open'" (click)="advance(o, 'preparing')">Start</button>
                <button class="btn btn-primary small" *ngIf="col === 'preparing'" (click)="advance(o, 'ready')">Ready</button>
                <button class="btn btn-primary small" *ngIf="col === 'ready'" (click)="advance(o, 'served')">Served</button>
                <button class="btn btn-ghost small" (click)="voidOrder(o)">Void</button>
              </div>
            </div>
          </div>
          <p class="empty" *ngIf="inCol(col).length === 0">Empty</p>
        </div>
      </div>
      <ng-template #loadTpl><div class="loading">Loading…</div></ng-template>
    </div>
  `,
  styles: [`
    .kds { background: #0f172a; color: #e2e8f0; min-height: calc(100vh - 120px); padding: 16px; border-radius: 14px; }
    .kds-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }
    .kds-head h1 { font-size: 22px; color: #fff; }
    .type-filter { background: #1e293b; color: #e2e8f0; border-color: #334155; max-width: 150px; }
    .board { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; align-items: start; }
    @media (max-width: 800px) { .board { grid-template-columns: 1fr; } }
    .col { background: #111c33; border: 1px solid #1e293b; border-radius: 12px; padding: 12px; min-height: 200px; }
    .col h3 { margin: 0 0 12px; color: #cbd5e1; display: flex; align-items: center; gap: 8px; }
    .count { background: #334155; color: #e2e8f0; border-radius: 999px; padding: 0 8px; font-size: 12px; }
    .ticket { background: #1e293b !important; color: #e2e8f0; border: 1px solid #334155; border-left: 4px solid #0ea5e9; padding: 12px; margin-bottom: 12px; border-radius: 10px; cursor: grab; }
    .ticket.rush { border-left-color: #f43f5e; }
    .ticket.warn { border-left-color: #f59e0b; }
    .ticket.aging { border-left-color: #ef4444; }
    .ticket strong { color: #fff; }
    .meta { display: flex; align-items: center; gap: 6px; font-size: 12px; color: #94a3b8; margin: 6px 0; flex-wrap: wrap; }
    .meta .timer { margin-left: auto; font-weight: 700; color: #38bdf8; }
    .ticket.warn .timer { color: #f59e0b; }
    .ticket.aging .timer { color: #ef4444; }
    .badge { padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .3px; }
    .type-dine_in { background: #0ea5e9; color: #fff; }
    .type-takeaway { background: #22c55e; color: #06210f; }
    .type-delivery { background: #a855f7; color: #fff; }
    .items { list-style: none; margin: 8px 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
    .items li { font-size: 14px; display: flex; align-items: center; gap: 6px; }
    .items li.done { color: #64748b; text-decoration: line-through; }
    .items .q { font-weight: 700; color: #38bdf8; }
    .item-bump { margin-left: auto; background: #22c55e; color: #06210f; border: none; border-radius: 6px; width: 22px; height: 22px; font-weight: 700; cursor: pointer; }
    .istatus { margin-left: auto; font-size: 10px; color: #22c55e; }
    .notes { background: rgba(245,158,11,.15); color: #fbbf24; border-radius: 8px; padding: 6px 8px; font-size: 12px; display: flex; gap: 6px; align-items: center; }
    .actions { margin-top: 10px; }
    .rush-btn { background: #334155; color: #cbd5e1; }
    .rush-btn.on { background: #f43f5e; color: #fff; }
    .btn.small { padding: 4px 10px; font-size: 12px; }
    .empty { color: #475569; text-align: center; padding: 20px 0; font-size: 13px; }
    .err { color: #f87171; font-size: 13px; }
    .loading { color: #94a3b8; padding: 40px; text-align: center; }
    .live { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; color: #94a3b8; }
    .live.on { color: #22c55e; }
    .kds .btn { background: #334155; color: #e2e8f0; border-color: #475569; }
    .kds .btn.btn-primary { background: #0ea5e9; color: #fff; border-color: #0ea5e9; }
    @media print {
      .kds { background: #fff; color: #000; }
      .no-print { display: none !important; }
      .ticket { background: #fff !important; color: #000; border: 1px solid #999; }
    }
  `],
})
export class KitchenComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private dialog = inject(DialogService);
  orders = signal<Order[]>([]);
  tables = signal<DiningTable[]>([]);
  columns = COLS;
  money = formatKina;
  live = signal(false);
  loading = signal(true);
  error = signal<string | null>(null);
  typeFilter = signal<string>('all');
  now = signal(Date.now());
  private socket?: Socket;
  private seen = new Set<string>();
  private firstLoad = true;
  private timer?: number;

  ngOnInit(): void {
    this.load();
    this.connect();
    this.timer = window.setInterval(() => this.now.set(Date.now()), 30000);
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => undefined);
    }
  }

  ngOnDestroy(): void {
    this.socket?.disconnect();
    if (this.timer) window.clearInterval(this.timer);
  }

  private connect(): void {
    const token = this.auth.token();
    const restaurantId = this.auth.activeRestaurantId();
    if (!token || !restaurantId) return;
    this.socket = io({ auth: { token, restaurantId } });
    this.socket.on('connect', () => this.live.set(true));
    this.socket.on('disconnect', () => this.live.set(false));
    this.socket.on('order:updated', () => this.load(true));
  }

  load(silent = false): void {
    if (!silent) this.loading.set(true);
    this.error.set(null);
    this.api.get<Order[]>('/api/kitchen').subscribe({
      next: (o) => {
        this.orders.set(o);
        this.loading.set(false);
        if (this.firstLoad) { o.forEach((x) => this.seen.add(x.id)); this.firstLoad = false; }
        else this.alertNew(o);
      },
      error: (e) => { this.error.set(e?.error?.error ?? 'Failed to load kitchen'); this.loading.set(false); },
    });
    if (this.tables().length === 0) this.api.get<DiningTable[]>('/api/tables').subscribe((t) => this.tables.set(t));
  }

  private alertNew(orders: Order[]): void {
    const fresh = orders.filter((o) => !this.seen.has(o.id));
    if (fresh.length === 0) return;
    fresh.forEach((o) => this.seen.add(o.id));
    this.beep();
    if ('Notification' in window && Notification.permission === 'granted') {
      const o = fresh[0];
      new Notification(`New order #${o.orderNumber}`, { body: `${o.items.length} items` });
    }
  }

  private beep(): void {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.frequency.value = 880; gain.gain.value = 0.08;
      osc.start(); setTimeout(() => { osc.stop(); ctx.close(); }, 180);
    } catch { /* ignore */ }
  }

  private tableLabelMap = () => new Map(this.tables().map((t) => [t.id, t.label]));
  tableLabel(id: string | null): string { return id ? this.tableLabelMap().get(id) ?? '—' : '—'; }
  typeShort(t: string): string { return t === 'dine_in' ? 'Dine-in' : t === 'takeaway' ? 'Takeaway' : t === 'delivery' ? 'Delivery' : t; }

  waitMin(o: Order): number { return Math.max(0, Math.floor((this.now() - new Date(o.createdAt).getTime()) / 60000)); }

  inCol(col: Column): Order[] {
    const f = this.typeFilter();
    return this.orders()
      .filter((o) => (f === 'all' || o.orderType === f))
      .filter((o) => (col === 'open' ? ['open', 'sent_to_kitchen'].includes(o.status) : col === 'preparing' ? o.status === 'preparing' : o.status === 'ready'))
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }
  title(col: Column): string { return col === 'open' ? 'New' : col === 'preparing' ? 'Preparing' : 'Ready'; }

  advance(o: Order, action: string): void {
    this.api.post(`/api/kitchen/${o.id}/advance`, { action }).subscribe({ next: () => this.load(true), error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }
  recall(o: Order): void { this.advance(o, 'recall'); }

  async voidOrder(o: Order): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Void order', message: `Void order #${o.orderNumber}? This cancels it and removes it from the kitchen.`, danger: true, confirmText: 'Void' }))) return;
    this.api.post(`/api/kitchen/${o.id}/void`, {}).subscribe({ next: () => this.load(true), error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }

  bumpItem(o: Order, it: OrderItem): void {
    if (!it.id) return;
    this.api.post(`/api/kitchen/${o.id}/items/${it.id}/ready`, {}).subscribe({ next: () => this.load(true), error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }
  toggleRush(o: Order): void {
    this.api.post(`/api/kitchen/${o.id}/rush`, { isRush: !o.isRush }).subscribe({ next: () => this.load(true), error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }

  onDragStart(o: Order, e: DragEvent): void { e.dataTransfer?.setData('text/plain', o.id); }

  onDrop(col: Column, e: DragEvent): void {
    e.preventDefault();
    const id = e.dataTransfer?.getData('text/plain');
    const o = this.orders().find((x) => x.id === id);
    if (!o) return;
    const current: Column = ['open', 'sent_to_kitchen'].includes(o.status) ? 'open' : o.status === 'preparing' ? 'preparing' : 'ready';
    if (COL_INDEX[col] > COL_INDEX[current]) this.advance(o, current === 'open' ? 'preparing' : 'ready');
    else if (COL_INDEX[col] < COL_INDEX[current]) this.recall(o);
  }

  toggleFullscreen(): void {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => undefined);
    else document.exitFullscreen().catch(() => undefined);
  }
}