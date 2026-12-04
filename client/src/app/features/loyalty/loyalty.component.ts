import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Customer, LoyaltyTransaction, Reward } from '../../core/models';
import { formatDate } from '../../core/format';
import { DialogService } from '../../shared/dialog.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'kai-loyalty',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Loyalty</h1>
      <div class="row">
        <input class="input search" placeholder="Search name, phone, email…" [(ngModel)]="search" />
        <button class="btn" (click)="exportCsv()" [disabled]="filtered().length === 0"><kai-icon name="reports"></kai-icon></button>
        <button class="btn btn-primary" (click)="open()"><kai-icon name="loyalty"></kai-icon> New customer</button>
      </div>
    </div>

    <div class="summary">
      <div class="kai-card sum"><div class="sum-label">Customers</div><div class="sum-value">{{ customers().length }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Points Out</div><div class="sum-value">{{ totalPoints() }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Awarded</div><div class="sum-value">{{ awarded() }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Redeemed</div><div class="sum-value">{{ redeemed() }}</div></div>
    </div>

    <p class="error" *ngIf="error()">{{ error() }}</p>
    <div class="loading" *ngIf="loading()">Loading…</div>

    <div class="kai-card" style="padding:8px 16px" *ngIf="!loading()">
      <table class="table">
        <thead><tr><th>Name</th><th>Contact</th><th>Tier</th><th class="amount">Points</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let c of filtered()">
            <td>{{ c.name }}<div class="muted small" *ngIf="c.notes">{{ c.notes }}</div></td>
            <td>{{ c.phone || c.email || '—' }}</td>
            <td><span class="badge" [class.gold]="tier(c) === 'Gold'" [class.silver]="tier(c) === 'Silver'">{{ tier(c) }}</span></td>
            <td class="amount">{{ c.loyaltyPoints }}</td>
            <td class="row">
              <button class="btn btn-ghost small" (click)="history(c)">History</button>
              <button class="btn small" (click)="award(c)">Award</button>
              <button class="btn small" (click)="redeem(c)">Redeem</button>
              <button class="btn btn-ghost small" (click)="open(c)">Edit</button>
              <button class="btn btn-ghost small" (click)="remove(c)">Del</button>
            </td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="filtered().length === 0">No customers.</p>
    </div>

    <div class="kai-card rewards" style="padding:16px; margin-top:16px">
      <div class="row spread"><h3 style="margin:0">Rewards</h3>
        <div class="row">
          <input class="input" placeholder="Reward name" [(ngModel)]="rewardName" style="max-width:160px" />
          <input class="input" type="number" placeholder="Points" [(ngModel)]="rewardPoints" style="max-width:100px" />
          <button class="btn" (click)="addReward()">Add</button>
        </div>
      </div>
      <div class="reward-row" *ngFor="let r of rewards()">
        <span class="grow"><strong>{{ r.name }}</strong> <span class="muted small">· {{ r.points }} pts</span></span>
        <button class="btn btn-ghost small" (click)="removeReward(r)">Delete</button>
      </div>
      <p class="muted small" *ngIf="rewards().length === 0">No rewards yet.</p>
    </div>

    <div class="overlay" *ngIf="openModal()" (click)="close()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <h3>{{ form.id ? 'Edit customer' : 'New customer' }}</h3>
        <label>Name</label><input class="input" [(ngModel)]="form.name" />
        <label>Phone</label><input class="input" [(ngModel)]="form.phone" />
        <label>Email</label><input class="input" [(ngModel)]="form.email" />
        <label>Birthday</label><input class="input" type="date" [(ngModel)]="form.birthday" />
        <label>Notes</label><input class="input" [(ngModel)]="form.notes" />
        <p class="error" *ngIf="error()">{{ error() }}</p>
        <div class="row" style="margin-top:14px; justify-content:flex-end">
          <button class="btn btn-ghost" (click)="close()">Cancel</button>
          <button class="btn btn-primary" (click)="save()">Save</button>
        </div>
      </div>
    </div>

    <div class="overlay" *ngIf="historyCustomer() as c" (click)="closeHistory()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <div class="row spread"><h3 style="margin:0">{{ c.name }} · History</h3><button class="btn btn-ghost small" (click)="closeHistory()"><kai-icon name="close"></kai-icon></button></div>
        <p class="muted small">Balance: {{ c.loyaltyPoints }} pts</p>
        <div class="txn" *ngFor="let t of transactions()">
          <span class="badge" [class.neg]="t.points < 0">{{ t.type }}</span>
          <span class="grow">{{ t.description || '—' }}</span>
          <span [class.pos]="t.points >= 0" [class.neg]="t.points < 0">{{ t.points >= 0 ? '+' : '' }}{{ t.points }}</span>
          <span class="muted small">{{ date(t.createdAt) }}</span>
        </div>
        <p class="muted small" *ngIf="transactions().length === 0">No transactions.</p>
      </div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .search { flex: 1; min-width: 180px; }
    .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; margin-bottom: 16px; }
    .sum { padding: 12px 14px; }
    .sum-label { color: var(--muted); font-size: 13px; }
    .sum-value { font-size: 22px; font-weight: 700; margin-top: 4px; }
    .table .amount { text-align: right; white-space: nowrap; }
    .badge { padding: 2px 8px; border-radius: 999px; background: #e2e8f0; color: #334155; font-size: 11px; font-weight: 600; text-transform: capitalize; }
    .badge.gold { background: #fef3c7; color: #b45309; }
    .badge.silver { background: #e2e8f0; color: #475569; }
    .badge.neg { background: #fee2e2; color: #b91c1c; }
    .small { font-size: 12px; }
    .btn.small { padding: 4px 8px; }
    .row { gap: 6px; flex-wrap: wrap; }
    .rewards h3 { font-size: 15px; }
    .reward-row { display: flex; align-items: center; gap: 8px; padding: 8px 0; border-bottom: 1px solid var(--border); }
    .reward-row:last-child { border-bottom: none; }
    .grow { flex: 1; }
    .pos { color: var(--success); font-weight: 600; }
    .neg { color: var(--danger); font-weight: 600; }
    .txn { display: flex; align-items: center; gap: 8px; padding: 8px 0; border-bottom: 1px solid var(--border); font-size: 13px; }
    .txn:last-child { border-bottom: none; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .loading { color: var(--muted); padding: 30px; text-align: center; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 460px; max-height: 90vh; overflow-y: auto; padding: 20px; }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
  `],
})
export class LoyaltyComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  customers = signal<Customer[]>([]);
  rewards = signal<Reward[]>([]);
  transactions = signal<LoyaltyTransaction[]>([]);
  historyCustomer = signal<Customer | null>(null);
  search = signal('');
  loading = signal(true);
  error = signal<string | null>(null);
  openModal = signal(false);
  rewardName = '';
  rewardPoints = 0;
  date = formatDate;

  form: { id?: string; name: string; phone: string; email: string; birthday: string; notes: string } = { name: '', phone: '', email: '', birthday: '', notes: '' };

  filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.customers().filter((c) => !q || c.name.toLowerCase().includes(q) || (c.phone ?? '').includes(q) || (c.email ?? '').toLowerCase().includes(q));
  });
  totalPoints = computed(() => this.customers().reduce((s, c) => s + c.loyaltyPoints, 0));

  awarded = signal(0);
  redeemed = signal(0);

  ngOnInit(): void { this.load(); this.loadRewards(); this.loadTotals(); }
  load(silent = false): void {
    if (!silent) this.loading.set(true);
    this.api.get<Customer[]>('/api/loyalty/customers').subscribe({
      next: (c) => { this.customers.set(c); this.loading.set(false); },
      error: (e) => { this.error.set(e?.error?.error ?? 'Failed to load customers'); this.loading.set(false); },
    });
  }
  loadRewards(): void { this.api.get<Reward[]>('/api/loyalty/rewards').subscribe({ next: (r) => this.rewards.set(r), error: () => undefined }); }
  loadTotals(): void {
    this.api.get<LoyaltyTransaction[]>('/api/loyalty/transactions').subscribe({
      next: (t) => { this.awarded.set(t.filter((x) => x.points > 0).reduce((s, x) => s + x.points, 0)); this.redeemed.set(t.filter((x) => x.points < 0).reduce((s, x) => s + Math.abs(x.points), 0)); },
      error: () => undefined,
    });
  }

  tier(c: Customer): 'Bronze' | 'Silver' | 'Gold' { return c.loyaltyPoints >= 500 ? 'Gold' : c.loyaltyPoints >= 100 ? 'Silver' : 'Bronze'; }

  open(c?: Customer): void {
    this.form = c ? { id: c.id, name: c.name, phone: c.phone ?? '', email: c.email ?? '', birthday: c.birthday ?? '', notes: c.notes ?? '' } : { name: '', phone: '', email: '', birthday: '', notes: '' };
    this.openModal.set(true);
    this.error.set(null);
  }
  close(): void { this.openModal.set(false); }

  save(): void {
    const body = { name: this.form.name, phone: this.form.phone || null, email: this.form.email || null, birthday: this.form.birthday || null, notes: this.form.notes || null };
    const req = this.form.id ? this.api.put(`/api/loyalty/customers/${this.form.id}`, body) : this.api.post('/api/loyalty/customers', body);
    req.subscribe({ next: () => { this.close(); this.load(true); this.loadTotals(); }, error: (e) => this.error.set(e.error?.error ?? 'Failed') });
  }

  async award(c: Customer): Promise<void> {
    const p = await this.dialog.prompt({ title: 'Award points', message: `Award points to ${c.name}`, defaultValue: '10', inputType: 'number' });
    if (p === null || p.trim() === '') return;
    this.api.post('/api/loyalty/award', { customerId: c.id, points: Number(p) }).subscribe({ next: () => { this.load(true); this.loadTotals(); }, error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }
  async redeem(c: Customer): Promise<void> {
    const p = await this.dialog.prompt({ title: 'Redeem points', message: `Redeem points from ${c.name}`, defaultValue: '100', inputType: 'number' });
    if (p === null || p.trim() === '') return;
    this.api.post('/api/loyalty/redeem', { customerId: c.id, points: Number(p) }).subscribe({
      next: () => { this.load(true); this.loadTotals(); },
      error: (e) => this.dialog.alert({ title: 'Redeem failed', message: e.error?.error ?? 'Redeem failed', danger: true }),
    });
  }

  history(c: Customer): void {
    this.historyCustomer.set(c);
    this.api.get<LoyaltyTransaction[]>(`/api/loyalty/customers/${c.id}/transactions`).subscribe({ next: (t) => this.transactions.set(t), error: () => this.transactions.set([]) });
  }
  closeHistory(): void { this.historyCustomer.set(null); this.transactions.set([]); }

  addReward(): void {
    if (!this.rewardName.trim() || !(Number(this.rewardPoints) > 0)) return;
    this.api.post('/api/loyalty/rewards', { name: this.rewardName, points: Number(this.rewardPoints) }).subscribe({
      next: () => { this.rewardName = ''; this.rewardPoints = 0; this.loadRewards(); },
      error: (e) => this.error.set(e?.error?.error ?? 'Failed'),
    });
  }
  removeReward(r: Reward): void {
    this.api.delete(`/api/loyalty/rewards/${r.id}`).subscribe({ next: () => this.loadRewards() });
  }

  async remove(c: Customer): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete customer', message: `Delete ${c.name} and their points?`, danger: true }))) return;
    this.api.delete(`/api/loyalty/customers/${c.id}`).subscribe({ next: () => { this.load(true); this.loadTotals(); } });
  }

  exportCsv(): void {
    const head = ['Name', 'Phone', 'Email', 'Points', 'Tier'];
    const body = this.filtered().map((c) => [c.name, c.phone ?? '', c.email ?? '', c.loyaltyPoints, this.tier(c)].join(','));
    const csv = [head.join(','), ...body].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'loyalty-customers.csv'; a.click();
    URL.revokeObjectURL(url);
  }
}