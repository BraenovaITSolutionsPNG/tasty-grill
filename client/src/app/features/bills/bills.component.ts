import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { io, Socket } from 'socket.io-client';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Order, PaymentMethod } from '../../core/models';
import { formatKina, formatDateTime, paymentMethodLabel, PAYMENT_METHODS } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';
import { DialogService } from '../../shared/dialog.service';

type StatusFilter = 'all' | 'paid' | 'unpaid';

@Component({
  selector: 'kai-bills',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Bills</h1>
      <div class="row no-print">
        <input class="input search" placeholder="Search order # or customer…" [(ngModel)]="search" />
        <input class="input" type="date" [(ngModel)]="from" style="max-width:150px" />
        <input class="input" type="date" [(ngModel)]="to" style="max-width:150px" />
        <button class="btn" (click)="exportCsv()" [disabled]="filtered().length === 0"><kai-icon name="reports"></kai-icon> Export</button>
        <button class="btn" (click)="load()" [disabled]="loading()"><kai-icon name="shifts"></kai-icon></button>
      </div>
    </div>

    <div class="tabs no-print">
      <button class="tab" [class.active]="status() === 'all'" (click)="setStatus('all')">All</button>
      <button class="tab" [class.active]="status() === 'paid'" (click)="setStatus('paid')">Paid</button>
      <button class="tab" [class.active]="status() === 'unpaid'" (click)="setStatus('unpaid')">Unpaid</button>
    </div>

    <p class="error no-print" *ngIf="error()">{{ error() }}</p>

    <div class="summary no-print" *ngIf="!loading()">
      <div class="kai-card sum"><div class="sum-label">Bills</div><div class="sum-value">{{ filtered().length }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Total</div><div class="sum-value">{{ money(sumTotal()) }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Paid</div><div class="sum-value">{{ money(sumPaid()) }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Outstanding</div><div class="sum-value">{{ money(sumOutstanding()) }}</div></div>
    </div>

    <div class="kai-card no-print" style="padding:8px 16px">
      <div class="loading" *ngIf="loading()">Loading…</div>
      <table class="table" *ngIf="!loading() && filtered().length">
        <thead><tr><th>#</th><th>Date</th><th>Customer</th><th>Type</th><th class="amount">Total</th><th>Payment</th><th>Status</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let o of filtered()">
            <td>#{{ o.orderNumber }}</td>
            <td>{{ dt(o.createdAt) }}</td>
            <td>{{ o.customerName || '—' }}</td>
            <td>{{ typeLabel(o.orderType) }}</td>
            <td class="amount">{{ money(o.total) }}<span class="refunded" *ngIf="refunded(o) > 0"> (refunded {{ money(refunded(o)) }})</span></td>
            <td>{{ o.payments.length ? label(o.payments[0].method) : 'Unpaid' }}</td>
            <td><span class="badge" [class.paid]="o.status === 'paid'" [class.cancel]="o.status === 'cancelled'">{{ o.status }}</span></td>
            <td><button class="btn btn-ghost small" (click)="select(o)">View</button></td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="!loading() && filtered().length === 0">No bills for this period.</p>
    </div>

    <div class="overlay" *ngIf="selected() as o" (click)="close()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <div class="row spread">
          <h3 style="margin:0">Bill #{{ o.orderNumber }}</h3>
          <button class="btn btn-ghost small no-print" (click)="close()"><kai-icon name="close"></kai-icon></button>
        </div>
        <p class="muted">{{ dt(o.createdAt) }} · {{ typeLabel(o.orderType) }}<span *ngIf="o.customerName"> · {{ o.customerName }}</span></p>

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
          <div class="row spread" *ngIf="refunded(o) > 0"><span>Refunded</span><span>-{{ money(refunded(o)) }}</span></div>
          <div class="row spread total" *ngIf="refunded(o) > 0"><strong>Net</strong><strong>{{ money(net(o)) }}</strong></div>
        </div>

        <div class="payments" *ngIf="o.payments.length">
          <div class="row spread small" *ngFor="let p of o.payments"><span>{{ label(p.method) }}</span><span>{{ money(p.amount) }}</span></div>
        </div>
        <div class="payments" *ngIf="o.refunds?.length">
          <div class="row spread small refund" *ngFor="let r of o.refunds"><span>Refund · {{ r.reason || rlabel(r.method) }}</span><span>-{{ money(r.amount) }}</span></div>
        </div>

        <p class="muted" *ngIf="o.customerNotes">Note: {{ o.customerNotes }}</p>

        <div class="refund-form no-print" *ngIf="o.status === 'paid' && refunded(o) < o.total">
          <div class="row">
            <input class="input" type="number" min="0" placeholder="Amount" [(ngModel)]="refundAmount" style="max-width:110px" />
            <input class="input" placeholder="Reason" [(ngModel)]="refundReason" />
            <button class="btn small" (click)="refund(o)" [disabled]="remainingRefund(o) <= 0">Refund</button>
          </div>
        </div>

        <div class="row no-print" style="margin-top:14px; gap:8px">
          <button class="btn" (click)="print()"><kai-icon name="bills"></kai-icon> Print</button>
          <button class="btn btn-primary" style="margin-left:auto" (click)="close()">Close</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .search { flex: 1; min-width: 180px; }
    .tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
    .tab { padding: 8px 16px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-weight: 600; color: var(--text); cursor: pointer; transition: background .15s, color .15s, border-color .15s; }
    .tab:hover { border-color: var(--primary); color: var(--primary); }
    .tab.active { background: var(--primary); color: #fff; border-color: var(--primary); box-shadow: 0 4px 12px rgba(185,28,28,.25); }
    .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-bottom: 16px; }
    .sum { padding: 12px 14px; }
    .sum-label { color: var(--muted); font-size: 13px; }
    .sum-value { font-size: 22px; font-weight: 700; margin-top: 4px; }
    .table .amount { text-align: right; white-space: nowrap; }
    .refunded { color: var(--danger); font-size: 12px; }
    .badge { padding: 2px 8px; border-radius: 999px; background: var(--bg); font-size: 12px; text-transform: capitalize; }
    .badge.paid { background: #dcfce7; color: #15803d; }
    .badge.cancel { background: #fee2e2; color: #b91c1c; }
    .loading { color: var(--muted); padding: 30px; text-align: center; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 480px; max-height: 90vh; overflow-y: auto; padding: 20px; }
    .total { font-size: 16px; }
    .summary-lines { border-top: 1px solid var(--border); padding-top: 10px; margin-top: 10px; display: flex; flex-direction: column; gap: 6px; }
    .payments { border-top: 1px dashed var(--border); margin-top: 10px; padding-top: 8px; display: flex; flex-direction: column; gap: 4px; }
    .payments .refund { color: var(--danger); }
    .refund-form { border-top: 1px dashed var(--border); margin-top: 12px; padding-top: 12px; }
    .small { font-size: 12px; }
    .btn.small { padding: 4px 10px; }
    @media print {
      .overlay { position: static; background: none; padding: 0; display: block; }
      .modal { width: 80mm; max-width: 80mm; margin: 0 auto; box-shadow: none; border: none; }
      .modal .btn, .modal .no-print { display: none !important; }
    }
  `],
})
export class BillsComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private dialog = inject(DialogService);
  orders = signal<Order[]>([]);
  status = signal<StatusFilter>('all');
  search = signal('');
  from = '';
  to = '';
  loading = signal(true);
  error = signal<string | null>(null);
  selected = signal<Order | null>(null);
  refundAmount = signal<number | null>(null);
  refundReason = signal('');
  live = signal(false);
  private socket?: Socket;

  methods = PAYMENT_METHODS;
  money = formatKina;
  dt = formatDateTime;
  label = paymentMethodLabel;

  filtered = computed(() => {
    const s = this.status();
    const q = this.search().trim().toLowerCase();
    const fromD = this.from ? new Date(`${this.from}T00:00:00`).getTime() : 0;
    const toD = this.to ? new Date(`${this.to}T23:59:59.999`).getTime() : Infinity;
    return this.orders().filter((o) => {
      if (s === 'paid' && o.status !== 'paid') return false;
      if (s === 'unpaid' && (o.status === 'paid' || o.status === 'cancelled')) return false;
      const t = new Date(o.createdAt).getTime();
      if (t < fromD || t > toD) return false;
      if (!q) return true;
      return String(o.orderNumber).includes(q) || (o.customerName ?? '').toLowerCase().includes(q) || (o.customerPhone ?? '').includes(q);
    });
  });

  sumTotal = computed(() => this.filtered().reduce((s, o) => s + Number(o.total || 0), 0));
  sumPaid = computed(() => this.filtered().filter((o) => o.status === 'paid').reduce((s, o) => s + Number(o.total || 0), 0));
  sumOutstanding = computed(() => this.filtered().filter((o) => o.status !== 'paid' && o.status !== 'cancelled').reduce((s, o) => s + Number(o.total || 0), 0));

  ngOnInit(): void {
    this.load();
    this.connectRealtime();
  }
  ngOnDestroy(): void { this.socket?.disconnect(); }

  private connectRealtime(): void {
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
    this.api.get<Order[]>('/api/orders').subscribe({
      next: (o) => { this.orders.set(o); this.loading.set(false); this.refreshSelected(); },
      error: (e) => { this.error.set(e?.error?.error ?? 'Failed to load bills'); this.loading.set(false); },
    });
  }
  private refreshSelected(): void {
    const sel = this.selected();
    if (!sel) return;
    const u = this.orders().find((o) => o.id === sel.id);
    if (u) this.selected.set(u);
  }

  setStatus(s: StatusFilter): void { this.status.set(s); }
  select(o: Order): void { this.selected.set(o); this.refundAmount.set(null); this.refundReason.set(''); }
  close(): void { this.selected.set(null); }

  typeLabel(t: string): string { return t === 'dine_in' ? 'Dine-in' : t === 'takeaway' ? 'Takeaway' : t === 'delivery' ? 'Delivery' : t; }
  rlabel(method: string): string { return paymentMethodLabel(method as PaymentMethod); }
  refunded(o: Order): number { return (o.refunds ?? []).reduce((s, r) => s + Number(r.amount || 0), 0); }
  net(o: Order): number { return Number(o.total || 0) - this.refunded(o); }
  remainingRefund(o: Order): number { return Math.max(0, Number(o.total || 0) - this.refunded(o)); }

  refund(o: Order): void {
    const amount = Number(this.refundAmount() ?? 0);
    if (!(amount > 0)) return;
    this.api.post<Order>(`/api/orders/${o.id}/refunds`, { amount, method: 'cash', reason: this.refundReason() || null }).subscribe({
      next: (updated) => { this.selected.set(updated); this.refundAmount.set(null); this.refundReason.set(''); this.load(true); },
      error: (e) => this.error.set(e?.error?.error ?? 'Failed to refund'),
    });
  }

  print(): void { window.print(); }

  exportCsv(): void {
    const head = ['Order', 'Date', 'Customer', 'Type', 'Total', 'Payment', 'Status'];
    const body = this.filtered().map((o) => [o.orderNumber, o.createdAt, o.customerName ?? '', o.orderType, o.total, o.payments.length ? o.payments[0].method : 'Unpaid', o.status].join(','));
    const csv = [head.join(','), ...body].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `bills-${this.from || 'all'}.csv`; a.click();
    URL.revokeObjectURL(url);
  }
}