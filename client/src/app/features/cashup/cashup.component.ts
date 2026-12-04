import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { io, Socket } from 'socket.io-client';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Cashup } from '../../core/models';
import { formatKina, formatDateTime, paymentMethodLabel } from '../../core/format';
import { DialogService } from '../../shared/dialog.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'kai-cashup',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Cashup</h1>
      <div class="row no-print">
        <input class="input search" placeholder="Search date…" [(ngModel)]="search" />
        <button class="btn" (click)="exportCsv()" [disabled]="filtered().length === 0"><kai-icon name="reports"></kai-icon> Export</button>
        <button class="btn btn-primary" (click)="openClose()"><kai-icon name="cashup"></kai-icon> Close today's cashup</button>
      </div>
    </div>

    <p class="error no-print" *ngIf="error()">{{ error() }}</p>

    <div class="summary" *ngIf="latest() as c">
      <div class="kai-card sum"><div class="sum-label">Cash</div><div class="sum-value">{{ money(c.cashTotal) }}</div></div>
      <div class="kai-card sum"><div class="sum-label">EFTPOS</div><div class="sum-value">{{ money(c.eftposTotal) }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Bank</div><div class="sum-value">{{ money(c.bankTransferTotal) }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Refunds</div><div class="sum-value">{{ money(c.refunds) }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Expenses</div><div class="sum-value">{{ money(c.expenses) }}</div></div>
      <div class="kai-card sum net"><div class="sum-label">Net Sales</div><div class="sum-value">{{ money(c.netSales) }}</div></div>
    </div>

    <div class="kai-card" style="padding:8px 16px">
      <div class="loading" *ngIf="loading()">Loading…</div>
      <table class="table" *ngIf="!loading() && filtered().length">
        <thead><tr><th>Closed</th><th>Orders</th><th class="amount">Cash</th><th class="amount">EFTPOS</th><th class="amount">Bank</th><th class="amount">Refunds</th><th class="amount">Expenses</th><th class="amount">Net</th><th>Status</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let c of filtered()" [class.voided]="c.voided">
            <td>{{ dt(c.closedAt) }}</td>
            <td>{{ c.orderCount ?? '—' }}</td>
            <td class="amount">{{ money(c.cashTotal) }}</td>
            <td class="amount">{{ money(c.eftposTotal) }}</td>
            <td class="amount">{{ money(c.bankTransferTotal) }}</td>
            <td class="amount">{{ money(c.refunds) }}</td>
            <td class="amount">{{ money(c.expenses) }}</td>
            <td class="amount">{{ money(c.netSales) }}</td>
            <td><span class="badge" [class.off]="c.voided">{{ c.voided ? 'Voided' : 'Closed' }}</span></td>
            <td><button class="btn btn-ghost small" (click)="select(c)">View</button></td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="!loading() && filtered().length === 0">No cashups yet.</p>
    </div>

    <div class="overlay" *ngIf="selected() as c" (click)="close()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <div class="row spread">
          <h3 style="margin:0">Cashup · {{ dt(c.closedAt) }}</h3>
          <button class="btn btn-ghost small no-print" (click)="close()"><kai-icon name="close"></kai-icon></button>
        </div>
        <p class="muted small" *ngIf="c.voided">Voided{{ c.reopenedAt ? ' on ' + dt(c.reopenedAt) : '' }}</p>
        <div class="summary-lines">
          <div class="row spread"><span>Orders</span><span>{{ c.orderCount ?? '—' }}</span></div>
          <div class="row spread"><span>Cash</span><span>{{ money(c.cashTotal) }}</span></div>
          <div class="row spread"><span>EFTPOS</span><span>{{ money(c.eftposTotal) }}</span></div>
          <div class="row spread"><span>Bank</span><span>{{ money(c.bankTransferTotal) }}</span></div>
          <div class="row spread"><span>Refunds</span><span>-{{ money(c.refunds) }}</span></div>
          <div class="row spread"><span>Expenses</span><span>-{{ money(c.expenses) }}</span></div>
          <div class="row spread total"><strong>Net Sales</strong><strong>{{ money(c.netSales) }}</strong></div>
        </div>

        <div class="payments" *ngIf="c.paymentBreakdown?.length">
          <h4>Payment breakdown</h4>
          <div class="row spread small" *ngFor="let p of c.paymentBreakdown"><span>{{ mlabel(p.method) }}</span><span>{{ money(p.amount) }}</span></div>
        </div>
        <div class="payments" *ngIf="c.expenseList?.length">
          <h4>Expenses</h4>
          <div class="row spread small" *ngFor="let e of c.expenseList"><span>{{ e.description }}</span><span>{{ money(e.amount) }}</span></div>
        </div>
        <p class="muted" *ngIf="c.notes">Notes: {{ c.notes }}</p>

        <div class="row no-print" style="margin-top:14px; gap:8px">
          <button class="btn" (click)="print()"><kai-icon name="bills"></kai-icon> Print</button>
          <button class="btn btn-danger" *ngIf="!c.voided" (click)="reopen(c)">Reopen</button>
          <button class="btn btn-primary" style="margin-left:auto" (click)="close()">Close</button>
        </div>
      </div>
    </div>

    <div class="overlay" *ngIf="closing()" (click)="cancelClose()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <h3>Close today's cashup</h3>
        <p class="muted">This will total today's payments and expenses and close the day.</p>
        <label>Notes (optional)</label>
        <input class="input" [(ngModel)]="closeNotes" placeholder="e.g. till balanced" />
        <p class="error" *ngIf="error()">{{ error() }}</p>
        <div class="row" style="margin-top:14px; justify-content:flex-end">
          <button class="btn btn-ghost" (click)="cancelClose()">Cancel</button>
          <button class="btn btn-primary" (click)="confirmClose()" [disabled]="saving()">{{ saving() ? 'Closing…' : 'Close cashup' }}</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .search { flex: 1; min-width: 140px; }
    .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; margin-bottom: 16px; }
    .sum { padding: 12px 14px; }
    .sum.net { background: var(--primary-soft); }
    .sum-label { color: var(--muted); font-size: 13px; }
    .sum-value { font-size: 20px; font-weight: 700; margin-top: 4px; }
    .table .amount { text-align: right; white-space: nowrap; }
    tr.voided { opacity: .55; }
    .badge { padding: 2px 8px; border-radius: 999px; background: #dcfce7; color: #15803d; font-size: 12px; text-transform: capitalize; }
    .badge.off { background: #fee2e2; color: #b91c1c; }
    .loading { color: var(--muted); padding: 30px; text-align: center; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 460px; max-height: 90vh; overflow-y: auto; padding: 20px; }
    .total { font-size: 16px; }
    .summary-lines { border-top: 1px solid var(--border); padding-top: 10px; margin-top: 10px; display: flex; flex-direction: column; gap: 6px; }
    .payments { border-top: 1px dashed var(--border); margin-top: 12px; padding-top: 10px; }
    .payments h4 { margin: 0 0 6px; font-size: 13px; }
    .small { font-size: 12px; }
    .btn.small { padding: 4px 10px; }
    .btn-danger { background: var(--danger); color: #fff; border-color: var(--danger); }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
  `],
})
export class CashupComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private dialog = inject(DialogService);
  cashups = signal<Cashup[]>([]);
  search = signal('');
  loading = signal(true);
  error = signal<string | null>(null);
  selected = signal<Cashup | null>(null);
  closing = signal(false);
  saving = signal(false);
  closeNotes = signal('');
  live = signal(false);
  private socket?: Socket;

  money = formatKina;
  dt = formatDateTime;
  label = paymentMethodLabel;
  mlabel(method: string): string { return paymentMethodLabel(method as never); }

  filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.cashups().filter((c) => !q || this.dt(c.closedAt).toLowerCase().includes(q) || c.notes?.toLowerCase().includes(q));
  });
  latest = computed(() => this.cashups()[0] ?? null);

  ngOnInit(): void { this.load(); this.connectRealtime(); }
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
    this.api.get<Cashup[]>('/api/cashup').subscribe({
      next: (c) => { this.cashups.set(c); this.loading.set(false); this.refreshSelected(); },
      error: (e) => { this.error.set(e?.error?.error ?? 'Failed to load cashups'); this.loading.set(false); },
    });
  }
  private refreshSelected(): void {
    const sel = this.selected();
    if (!sel) return;
    const u = this.cashups().find((c) => c.id === sel.id);
    if (u) this.selected.set(u);
  }

  select(c: Cashup): void { this.selected.set(c); }
  close(): void { this.selected.set(null); }

  openClose(): void { this.closeNotes.set(''); this.error.set(null); this.closing.set(true); }
  cancelClose(): void { this.closing.set(false); }
  confirmClose(): void {
    this.saving.set(true);
    this.error.set(null);
    this.api.post('/api/cashup', { notes: this.closeNotes() || null }).subscribe({
      next: () => { this.saving.set(false); this.closing.set(false); this.load(true); },
      error: (e) => { this.saving.set(false); this.error.set(e?.error?.error ?? 'Failed to close cashup'); },
    });
  }

  async reopen(c: Cashup): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Reopen cashup', message: 'Void this cashup so the day can be closed again?', danger: true }))) return;
    this.api.post(`/api/cashup/${c.id}/reopen`, {}).subscribe({ next: () => { this.close(); this.load(true); }, error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }

  print(): void { window.print(); }

  exportCsv(): void {
    const head = ['Closed', 'Orders', 'Cash', 'EFTPOS', 'Bank', 'Refunds', 'Expenses', 'Net', 'Status'];
    const body = this.filtered().map((c) => [c.closedAt, c.orderCount ?? '', c.cashTotal, c.eftposTotal, c.bankTransferTotal, c.refunds, c.expenses, c.netSales, c.voided ? 'Voided' : 'Closed'].join(','));
    const csv = [head.join(','), ...body].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'cashups.csv'; a.click();
    URL.revokeObjectURL(url);
  }
}