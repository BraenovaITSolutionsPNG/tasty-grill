import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Reservation, DiningTable } from '../../core/models';
import { formatKina, todayKey } from '../../core/format';
import { DialogService } from '../../shared/dialog.service';
import { IconComponent } from '../../shared/icon.component';

const STATUSES = ['pending', 'confirmed', 'seated', 'waitlisted', 'cancelled'];

@Component({
  selector: 'kai-reservations',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Reservations</h1>
      <div class="row">
        <input class="input search" placeholder="Search name or phone…" [(ngModel)]="search" />
        <input class="input" type="date" [(ngModel)]="date" style="max-width:150px" />
        <button class="btn" *ngIf="date" (click)="clearDate()">All dates</button>
        <button class="btn" (click)="exportCsv()" [disabled]="filtered().length === 0"><kai-icon name="reports"></kai-icon></button>
        <button class="btn btn-primary" (click)="open()"><kai-icon name="reservations"></kai-icon> New</button>
      </div>
    </div>

    <div class="tabs">
      <button class="tab" [class.active]="status() === 'all'" (click)="setStatus('all')">All</button>
      <button class="tab" *ngFor="let s of statuses" [class.active]="status() === s" (click)="setStatus(s)">{{ s }}</button>
    </div>

    <div class="summary">
      <div class="kai-card sum"><div class="sum-label">Today</div><div class="sum-value">{{ todayCount() }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Covers Today</div><div class="sum-value">{{ coversToday() }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Pending</div><div class="sum-value">{{ countStatus('pending') }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Seated</div><div class="sum-value">{{ countStatus('seated') }}</div></div>
    </div>

    <p class="error" *ngIf="error()">{{ error() }}</p>
    <div class="loading" *ngIf="loading()">Loading…</div>

    <div class="kai-card" style="padding:8px 16px" *ngIf="!loading()">
      <table class="table">
        <thead><tr><th>Time</th><th>Customer</th><th>Party</th><th>Table</th><th>Deposit</th><th>Status</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let r of filtered()">
            <td>{{ r.reservationTime }}<div class="muted small">{{ r.reservationDate }}</div></td>
            <td>{{ r.customerName }}<div class="muted small">{{ r.customerPhone || r.customerEmail || '' }}</div></td>
            <td>{{ r.partySize }}</td>
            <td>{{ tableLabel(r.tableId) }}</td>
            <td>{{ r.deposit ? money(r.deposit) : '—' }}</td>
            <td><span class="badge" [class.cancel]="r.status === 'cancelled'" [class.seated]="r.status === 'seated'" [class.wait]="r.status === 'waitlisted'">{{ r.status }}</span></td>
            <td class="row">
              <button class="btn btn-ghost small" *ngIf="r.status === 'pending'" (click)="setStatusOn(r, 'confirmed')">Confirm</button>
              <button class="btn btn-ghost small" *ngIf="r.status === 'confirmed'" (click)="setStatusOn(r, 'seated')">Seat</button>
              <button class="btn btn-ghost small" *ngIf="r.status === 'pending'" (click)="setStatusOn(r, 'waitlisted')">Waitlist</button>
              <button class="btn btn-ghost small" (click)="open(r)">Edit</button>
              <button class="btn btn-ghost small" (click)="remove(r)">Del</button>
            </td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="filtered().length === 0">No reservations.</p>
    </div>

    <div class="overlay" *ngIf="openModal()" (click)="close()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <h3>{{ form.id ? 'Edit reservation' : 'New reservation' }}</h3>
        <label>Customer name</label><input class="input" [(ngModel)]="form.customerName" />
        <div class="grid2">
          <div><label>Phone</label><input class="input" [(ngModel)]="form.customerPhone" /></div>
          <div><label>Email</label><input class="input" [(ngModel)]="form.customerEmail" /></div>
          <div><label>Date</label><input class="input" type="date" [(ngModel)]="form.reservationDate" /></div>
          <div><label>Time</label><input class="input" type="time" [(ngModel)]="form.reservationTime" /></div>
          <div><label>Party size</label><input class="input" type="number" [(ngModel)]="form.partySize" /></div>
          <div><label>Duration (min)</label><input class="input" type="number" [(ngModel)]="form.durationMinutes" /></div>
          <div><label>Table</label>
            <select class="select" [(ngModel)]="form.tableId">
              <option [ngValue]="null">— None —</option>
              <option *ngFor="let t of tables()" [ngValue]="t.id">{{ t.label }}</option>
            </select>
          </div>
          <div><label>Status</label>
            <select class="select" [(ngModel)]="form.status">
              <option *ngFor="let s of statuses" [value]="s">{{ s }}</option>
            </select>
          </div>
          <div><label>Deposit (K)</label><input class="input" type="number" [(ngModel)]="form.deposit" /></div>
        </div>
        <label>Notes</label><input class="input" [(ngModel)]="form.notes" />
        <p class="error" *ngIf="error()">{{ error() }}</p>
        <div class="row" style="margin-top:14px; justify-content:flex-end">
          <button class="btn btn-ghost" (click)="close()">Cancel</button>
          <button class="btn btn-primary" (click)="save()">Save</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .search { flex: 1; min-width: 160px; }
    .tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
    .tab { padding: 8px 16px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-weight: 600; color: var(--text); cursor: pointer; text-transform: capitalize; }
    .tab.active { background: var(--primary); color: #fff; border-color: var(--primary); box-shadow: 0 4px 12px rgba(185,28,28,.25); }
    .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; margin-bottom: 16px; }
    .sum { padding: 12px 14px; }
    .sum-label { color: var(--muted); font-size: 13px; }
    .sum-value { font-size: 22px; font-weight: 700; margin-top: 4px; }
    .badge { padding: 2px 8px; border-radius: 999px; background: #fef3c7; color: #b45309; font-size: 11px; font-weight: 600; text-transform: capitalize; white-space: nowrap; }
    .badge.cancel { background: #fee2e2; color: #b91c1c; }
    .badge.seated { background: #dcfce7; color: #15803d; }
    .badge.wait { background: #e2e8f0; color: #475569; }
    .small { font-size: 12px; }
    .btn.small { padding: 4px 8px; }
    .row { gap: 6px; flex-wrap: wrap; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .loading { color: var(--muted); padding: 30px; text-align: center; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 520px; max-height: 90vh; overflow-y: auto; padding: 20px; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
  `],
})
export class ReservationsComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  reservations = signal<Reservation[]>([]);
  tables = signal<DiningTable[]>([]);
  status = signal<string>('all');
  search = signal('');
  date = '';
  loading = signal(true);
  error = signal<string | null>(null);
  openModal = signal(false);
  statuses = STATUSES;
  money = formatKina;

  form: { id?: string; customerName: string; customerPhone: string; customerEmail: string; partySize: number; reservationDate: string; reservationTime: string; durationMinutes: number; tableId: string | null; status: string; notes: string; deposit: number } = {
    customerName: '', customerPhone: '', customerEmail: '', partySize: 2, reservationDate: todayKey(), reservationTime: '18:00', durationMinutes: 90, tableId: null, status: 'pending', notes: '', deposit: 0,
  };

  filtered = computed(() => {
    const s = this.status();
    const q = this.search().trim().toLowerCase();
    return this.reservations().filter((r) => {
      if (s !== 'all' && r.status !== s) return false;
      if (!q) return true;
      return r.customerName.toLowerCase().includes(q) || (r.customerPhone ?? '').includes(q) || (r.customerEmail ?? '').toLowerCase().includes(q);
    });
  });

  todayCount = computed(() => this.reservations().filter((r) => r.reservationDate === todayKey() && r.status !== 'cancelled').length);
  coversToday = computed(() => this.reservations().filter((r) => r.reservationDate === todayKey() && r.status !== 'cancelled').reduce((s, r) => s + r.partySize, 0));
  countStatus = (s: string) => this.reservations().filter((r) => r.status === s).length;

  ngOnInit(): void { this.load(); this.api.get<DiningTable[]>('/api/tables').subscribe((t) => this.tables.set(t)); }

  load(silent = false): void {
    if (!silent) this.loading.set(true);
    this.error.set(null);
    const q = this.date ? `?date=${this.date}` : '';
    this.api.get<Reservation[]>(`/api/reservations${q}`).subscribe({
      next: (r) => { this.reservations.set(r); this.loading.set(false); },
      error: (e) => { this.error.set(e?.error?.error ?? 'Failed to load reservations'); this.loading.set(false); },
    });
  }

  tableLabel(id: string | null): string { return id ? this.tables().find((t) => t.id === id)?.label ?? '—' : '—'; }
  setStatus(s: string): void { this.status.set(s); }
  clearDate(): void { this.date = ''; this.load(); }

  open(r?: Reservation): void {
    this.form = r
      ? { id: r.id, customerName: r.customerName, customerPhone: r.customerPhone ?? '', customerEmail: r.customerEmail ?? '', partySize: r.partySize, reservationDate: r.reservationDate, reservationTime: r.reservationTime, durationMinutes: r.durationMinutes, tableId: r.tableId, status: r.status, notes: r.notes ?? '', deposit: r.deposit ?? 0 }
      : { customerName: '', customerPhone: '', customerEmail: '', partySize: 2, reservationDate: this.date || todayKey(), reservationTime: '18:00', durationMinutes: 90, tableId: null, status: 'pending', notes: '', deposit: 0 };
    this.openModal.set(true);
    this.error.set(null);
  }
  close(): void { this.openModal.set(false); }

  save(): void {
    const body = {
      customerName: this.form.customerName, customerPhone: this.form.customerPhone || null, customerEmail: this.form.customerEmail || null,
      partySize: Number(this.form.partySize), reservationDate: this.form.reservationDate, reservationTime: this.form.reservationTime,
      durationMinutes: Number(this.form.durationMinutes), tableId: this.form.tableId, status: this.form.status,
      notes: this.form.notes || null, deposit: Number(this.form.deposit ?? 0),
    };
    const req = this.form.id ? this.api.put(`/api/reservations/${this.form.id}`, body) : this.api.post('/api/reservations', body);
    req.subscribe({ next: () => { this.close(); this.load(true); }, error: (e) => this.error.set(e.error?.error ?? 'Failed') });
  }

  setStatusOn(r: Reservation, s: string): void {
    this.api.put(`/api/reservations/${r.id}`, { status: s }).subscribe({ next: () => this.load(true), error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }

  async remove(r: Reservation): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete reservation', message: `Delete reservation for ${r.customerName}?`, danger: true }))) return;
    this.api.delete(`/api/reservations/${r.id}`).subscribe({ next: () => this.load(true) });
  }

  exportCsv(): void {
    const head = ['Date', 'Time', 'Customer', 'Party', 'Table', 'Status', 'Deposit'];
    const body = this.filtered().map((r) => [r.reservationDate, r.reservationTime, r.customerName, r.partySize, this.tableLabel(r.tableId), r.status, r.deposit ?? 0].join(','));
    const csv = [head.join(','), ...body].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'reservations.csv'; a.click();
    URL.revokeObjectURL(url);
  }
}