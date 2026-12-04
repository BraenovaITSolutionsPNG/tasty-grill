import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { io, Socket } from 'socket.io-client';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Order, DiningTable, PaymentMethod } from '../../core/models';
import { formatKina, formatDateTime, paymentMethodLabel, PAYMENT_METHODS } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';
import { DialogService } from '../../shared/dialog.service';

const STATUSES = ['open', 'sent_to_kitchen', 'preparing', 'ready', 'served', 'paid', 'cancelled'] as const;

@Component({
  selector: 'kai-orders',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Orders</h1>
      <div class="row no-print">
        <input class="input search" placeholder="Search order #, customer, table…" [(ngModel)]="search" />
        <input class="input" type="date" [(ngModel)]="date" (change)="load()" style="max-width:160px" />
        <button class="btn" *ngIf="date" (click)="clearDate()">All dates</button>
        <button class="btn" (click)="exportCsv()" [disabled]="filtered().length === 0"><kai-icon name="reports"></kai-icon> Export</button>
        <button class="btn" (click)="load()" [disabled]="loading()"><kai-icon name="shifts"></kai-icon></button>
      </div>
    </div>

    <div class="tabs no-print">
      <button class="tab" [class.active]="status() === 'all'" (click)="setStatus('all')">All</button>
      <button class="tab" *ngFor="let s of statuses" [class.active]="status() === s" (click)="setStatus(s)">{{ s }}</button>
    </div>

    <p class="error no-print" *ngIf="error()">{{ error() }}</p>

    <div class="summary" *ngIf="!loading()">
      <div class="kai-card sum"><div class="sum-label">Orders</div><div class="sum-value">{{ filtered().length }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Total Value</div><div class="sum-value">{{ money(sumTotal()) }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Paid</div><div class="sum-value">{{ money(sumPaid()) }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Outstanding</div><div class="sum-value">{{ money(sumOutstanding()) }}</div></div>
    </div>

    <div class="kai-card" style="padding:8px 16px">
      <div class="table-wrap" *ngIf="loading()">
        <div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>
      </div>
      <table class="table" *ngIf="!loading() && filtered().length">
        <thead><tr><th>#</th><th>Date</th><th>Customer</th><th>Type</th><th>Table</th><th>Items</th><th class="amount">Total</th><th>Status</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let o of filtered()">
            <td>#{{ o.orderNumber }}</td>
            <td>{{ dt(o.createdAt) }}</td>
            <td>{{ o.customerName || '—' }}</td>
            <td>{{ typeLabel(o.orderType) }}</td>
            <td>{{ tableLabel(o.tableId) }}</td>
            <td>{{ o.items.length }}</td>
            <td class="amount">{{ money(o.total) }}</td>
            <td><span class="badge" [class.s-paid]="o.status === 'paid'" [class.s-cancel]="o.status === 'cancelled'" [class.s-active]="isActive(o.status)">{{ o.status }}</span></td>
            <td><button class="btn btn-ghost small" (click)="select(o)">View</button></td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="!loading() && filtered().length === 0">No orders for this period.</p>
    </div>

    <div class="overlay" *ngIf="selected() as o" (click)="close()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <div class="row spread">
          <h3 style="margin:0">Order #{{ o.orderNumber }}</h3>
          <button class="btn btn-ghost small no-print" (click)="close()"><kai-icon name="close"></kai-icon></button>
        </div>
        <p class="muted">{{ dt(o.createdAt) }} · {{ typeLabel(o.orderType) }} · {{ tableLabel(o.tableId) }}</p>
        <p class="muted" *ngIf="o.customerName">Customer: {{ o.customerName }} <span *ngIf="o.customerPhone">({{ o.customerPhone }})</span></p>

        <table class="table">
          <thead><tr><th>Item</th><th>Qty</th><th class="amount">Price</th></tr></thead>
          <tbody>
            <tr *ngFor="let it of o.items">
              <td>{{ it.productName }}<div class="muted small" *ngIf="it.notes">{{ it.notes }}</div></td>
              <td>{{ it.quantity }}</td>
              <td class="amount">{{ money(it.unitPrice) }}</td>
            </tr>
          </tbody>
        </table>

        <div class="summary-lines">
          <div class="row spread"><span>Subtotal</span><span>{{ money(o.subtotal) }}</span></div>
          <div class="row spread" *ngIf="o.discountAmount"><span>Discount</span><span>-{{ money(o.discountAmount) }}</span></div>
          <div class="row spread"><span>Tax</span><span>{{ money(o.tax) }}</span></div>
          <div class="row spread total"><strong>Total</strong><strong>{{ money(o.total) }}</strong></div>
        </div>

        <div class="payments" *ngIf="o.payments.length">
          <div class="row spread small" *ngFor="let p of o.payments"><span>{{ label(p.method) }}</span><span>{{ money(p.amount) }}</span></div>
        </div>

        <p class="muted" *ngIf="o.customerNotes">Note: {{ o.customerNotes }}</p>

        <div class="pay-form no-print" *ngIf="o.status !== 'paid' && o.status !== 'cancelled'">
          <div class="row">
            <select class="select" [(ngModel)]="payMethod" style="max-width:140px">
              <option *ngFor="let m of methods" [value]="m">{{ label(m) }}</option>
            </select>
            <input class="input" type="number" min="0" [(ngModel)]="payAmount" style="max-width:120px" />
            <span class="muted small">Due {{ money(remaining(o)) }}</span>
            <button class="btn small" (click)="recordPayment(o)" [disabled]="remaining(o) <= 0">Add</button>
          </div>
        </div>

        <div class="row no-print" style="margin-top:14px; gap:8px">
          <button class="btn" (click)="print()"><kai-icon name="bills"></kai-icon> Print</button>
          <button class="btn btn-danger" *ngIf="o.status !== 'paid' && o.status !== 'cancelled'" (click)="cancelOrder(o)">Cancel</button>
          <button class="btn btn-primary" style="margin-left:auto" (click)="close()">Close</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .search { flex: 1; min-width: 200px; }
    .tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
    .tab { padding: 8px 16px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-weight: 600; color: var(--text); cursor: pointer; white-space: nowrap; text-transform: capitalize; transition: background .15s, color .15s, border-color .15s; }
    .tab:hover { border-color: var(--primary); color: var(--primary); }
    .tab.active { background: var(--primary); color: #fff; border-color: var(--primary); box-shadow: 0 4px 12px rgba(185,28,28,.25); }
    .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 16px; }
    .sum { padding: 14px; }
    .sum-label { color: var(--muted); font-size: 13px; font-weight: 500; }
    .sum-value { font-size: 22px; font-weight: 700; margin-top: 6px; }
    .table-wrap { display: flex; flex-direction: column; gap: 8px; padding: 8px 0; }
    .skeleton { height: 28px; border-radius: 6px; background: linear-gradient(90deg, #eef2f7 25%, #e5ebf3 37%, #eef2f7 63%); background-size: 400% 100%; animation: shimmer 1.2s infinite; }
    @keyframes shimmer { 0% { background-position: 100% 0; } 100% { background-position: -100% 0; } }
    .table .amount { text-align: right; white-space: nowrap; }
    .badge { padding: 2px 8px; border-radius: 999px; background: var(--bg); font-size: 12px; text-transform: capitalize; }
    .badge.s-paid { background: #dcfce7; color: #15803d; }
    .badge.s-cancel { background: #fee2e2; color: #b91c1c; }
    .badge.s-active { background: #dbeafe; color: #1d4ed8; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 480px; max-height: 88vh; overflow-y: auto; padding: 20px; }
    .total { font-size: 16px; }
    .summary-lines { border-top: 1px solid var(--border); padding-top: 10px; margin-top: 10px; display: flex; flex-direction: column; gap: 6px; }
    .payments { border-top: 1px dashed var(--border); margin-top: 10px; padding-top: 8px; display: flex; flex-direction: column; gap: 4px; }
    .pay-form { border-top: 1px dashed var(--border); margin-top: 12px; padding-top: 12px; }
    .small { font-size: 12px; }
    input[type=date] { width: auto; }
    .btn-danger { background: var(--danger); color: #fff; border-color: var(--danger); }
  `],
})
export class OrdersComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private dialog = inject(DialogService);

  orders = signal<Order[]>([]);
  tables = signal<DiningTable[]>([]);
  selected = signal<Order | null>(null);
  status = signal<string>('all');
  search = signal('');
  date = '';
  loading = signal(false);
  error = signal<string | null>(null);
  payMethod = signal<PaymentMethod>('cash');
  payAmount = signal<number | null>(null);
  live = signal(false);
  private socket?: Socket;

  statuses = STATUSES;
  methods = PAYMENT_METHODS;
  money = formatKina;
  dt = formatDateTime;
  label = paymentMethodLabel;

  private tableLabelMap = computed(() => new Map(this.tables().map((t) => [t.id, t.label])));

  filtered = computed(() => {
    const s = this.status();
    const q = this.search().trim().toLowerCase();
    return this.orders().filter((o) => {
      if (s !== 'all' && o.status !== s) return false;
      if (!q) return true;
      const hay = [String(o.orderNumber), o.customerName ?? '', o.customerPhone ?? '', this.tableLabel(o.tableId)].join(' ').toLowerCase();
      return hay.includes(q);
    });
  });

  sumTotal = computed(() => this.filtered().reduce((s, o) => s + Number(o.total || 0), 0));
  sumPaid = computed(() => this.filtered().filter((o) => o.status === 'paid').reduce((s, o) => s + Number(o.total || 0), 0));
  sumOutstanding = computed(() => this.filtered().filter((o) => o.status !== 'paid' && o.status !== 'cancelled').reduce((s, o) => s + this.remaining(o), 0));

  ngOnInit(): void {
    this.load();
    this.api.get<DiningTable[]>('/api/tables').subscribe((t) => this.tables.set(t));
    this.connectRealtime();
  }

  ngOnDestroy(): void { window.removeEventListener('keydown', this.onKey); this.socket?.disconnect(); }

  private connectRealtime(): void {
    const token = this.auth.token();
    const restaurantId = this.auth.activeRestaurantId();
    if (!token || !restaurantId) return;
    this.socket = io({ auth: { token, restaurantId } });
    this.socket.on('connect', () => this.live.set(true));
    this.socket.on('disconnect', () => this.live.set(false));
    this.socket.on('order:updated', () => this.load(true));
  }

  private onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') this.selected.set(null);
  };
  constructor() { window.addEventListener('keydown', this.onKey); }

  load(silent = false): void {
    if (!silent) this.loading.set(true);
    this.error.set(null);
    const q = this.date ? `?date=${this.date}` : '';
    this.api.get<Order[]>(`/api/orders${q}`).subscribe({
      next: (o) => { this.orders.set(o); this.loading.set(false); this.refreshSelected(); },
      error: (e) => { this.error.set(e?.error?.error ?? 'Failed to load orders'); this.loading.set(false); },
    });
  }

  private refreshSelected(): void {
    const sel = this.selected();
    if (!sel) return;
    const updated = this.orders().find((o) => o.id === sel.id);
    if (updated) this.selected.set(updated);
  }

  setStatus(s: string): void { this.status.set(s); }
  clearDate(): void { this.date = ''; this.load(); }
  select(o: Order): void { this.selected.set(o); this.payAmount.set(Math.max(0, this.remaining(o))); }
  close(): void { this.selected.set(null); }

  typeLabel(t: string): string { return t === 'dine_in' ? 'Dine-in' : t === 'takeaway' ? 'Takeaway' : t === 'delivery' ? 'Delivery' : t; }
  tableLabel(id: string | null): string { return id ? this.tableLabelMap().get(id) ?? '—' : '—'; }
  isActive(s: string): boolean { return ['open', 'sent_to_kitchen', 'preparing', 'ready'].includes(s); }

  remaining(o: Order): number {
    const paid = (o.payments ?? []).reduce((s, p) => s + Number(p.amount || 0), 0);
    return Math.max(0, Number(o.total || 0) - paid);
  }

  recordPayment(o: Order): void {
    const amount = Number(this.payAmount() ?? 0);
    if (!(amount > 0)) return;
    this.api.post<Order>(`/api/orders/${o.id}/payments`, { method: this.payMethod(), amount }).subscribe({
      next: (updated) => { this.selected.set(updated); this.payAmount.set(Math.max(0, this.remaining(updated))); this.load(true); },
      error: (e) => this.error.set(e?.error?.error ?? 'Failed to record payment'),
    });
  }

  async cancelOrder(o: Order): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Cancel order', message: `Cancel order #${o.orderNumber}?`, danger: true }))) return;
    this.api.patch<Order>(`/api/orders/${o.id}/status`, { status: 'cancelled' }).subscribe({
      next: (updated) => { this.selected.set(updated); this.load(true); },
      error: (e) => this.error.set(e?.error?.error ?? 'Failed to cancel order'),
    });
  }

  print(): void { window.print(); }

  exportCsv(): void {
    const rows = this.filtered();
    const head = ['Order', 'Date', 'Customer', 'Type', 'Table', 'Items', 'Total', 'Status'];
    const body = rows.map((o) => [o.orderNumber, o.createdAt, o.customerName ?? '', o.orderType, this.tableLabel(o.tableId), o.items.length, o.total, o.status].join(','));
    const csv = [head.join(','), ...body].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orders-${this.date || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}