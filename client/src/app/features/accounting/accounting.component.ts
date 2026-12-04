import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Expense, ExpenseCategory } from '../../core/models';
import { formatKina, formatDate } from '../../core/format';
import { DialogService } from '../../shared/dialog.service';
import { IconComponent } from '../../shared/icon.component';

const DEFAULT_CATEGORIES = ['Rent', 'Utilities', 'Salaries', 'Supplies', 'Transport', 'Maintenance', 'Other'];

@Component({
  selector: 'kai-accounting',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Accounting Expenses</h1>
      <div class="row">
        <input class="input search" placeholder="Search note…" [(ngModel)]="search" />
        <select class="select" [(ngModel)]="filterCategory" style="max-width:150px">
          <option value="all">All categories</option>
          <option *ngFor="let c of categoryNames()" [value]="c">{{ c }}</option>
        </select>
        <input class="input" type="date" [(ngModel)]="from" style="max-width:150px" />
        <input class="input" type="date" [(ngModel)]="to" style="max-width:150px" />
        <button class="btn" (click)="exportCsv()" [disabled]="filtered().length === 0"><kai-icon name="reports"></kai-icon></button>
        <button class="btn btn-primary" (click)="open()"><kai-icon name="accounting"></kai-icon> New expense</button>
      </div>
    </div>

    <div class="summary">
      <div class="kai-card sum"><div class="sum-label">Filtered Total</div><div class="sum-value">{{ money(sumFiltered()) }}</div></div>
      <div class="kai-card sum"><div class="sum-label">This Month</div><div class="sum-value">{{ money(monthTotal()) }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Expenses</div><div class="sum-value">{{ filtered().length }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Top Category</div><div class="sum-value small">{{ topCategory() }}</div></div>
    </div>

    <p class="error" *ngIf="error()">{{ error() }}</p>
    <div class="loading" *ngIf="loading()">Loading…</div>

    <div class="kai-card" style="padding:8px 16px" *ngIf="!loading()">
      <table class="table">
        <thead><tr><th>Date</th><th>Category</th><th>Note</th><th>Receipt</th><th>Recurring</th><th class="amount">Amount</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let e of filtered()">
            <td>{{ date(e.createdAt) }}</td>
            <td>{{ e.category }}</td>
            <td>{{ e.note || '—' }}</td>
            <td><a class="link" *ngIf="e.receiptUrl" [href]="e.receiptUrl" target="_blank">View</a><span class="muted" *ngIf="!e.receiptUrl">—</span></td>
            <td><span class="badge" *ngIf="e.isRecurring">{{ e.frequency }}</span><span class="muted" *ngIf="!e.isRecurring">—</span></td>
            <td class="amount">{{ money(e.amount) }}</td>
            <td class="row">
              <button class="btn btn-ghost small" (click)="open(e)">Edit</button>
              <button class="btn btn-ghost small" (click)="remove(e)">Delete</button>
            </td>
          </tr>
        </tbody>
      </table>
      <div class="row spread total" style="padding-top:10px"><strong>Total</strong><strong>{{ money(sumFiltered()) }}</strong></div>
      <p class="muted" *ngIf="filtered().length === 0">No expenses.</p>
    </div>

    <div class="overlay" *ngIf="openModal()" (click)="close()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <h3>{{ form.id ? 'Edit expense' : 'New expense' }}</h3>
        <label>Category</label>
        <div class="row">
          <select class="select" [(ngModel)]="form.category" style="flex:1">
            <option *ngFor="let c of categoryNames()" [value]="c">{{ c }}</option>
          </select>
          <button type="button" class="btn" (click)="addCategory()">+ New</button>
        </div>
        <label>Amount (K)</label>
        <input class="input" type="number" [(ngModel)]="form.amount" />
        <label>Note</label>
        <input class="input" [(ngModel)]="form.note" />
        <label>Receipt</label>
        <div class="img-picker">
          <div class="img-preview" *ngIf="form.receiptUrl; else noImg" [style.background-image]="'url(' + form.receiptUrl + ')'"></div>
          <ng-template #noImg><div class="img-preview placeholder">No receipt</div></ng-template>
          <div class="img-actions">
            <label class="btn btn-ghost file-btn">Choose from device<input type="file" accept="image/*" (change)="onFile($event)" hidden /></label>
            <button type="button" class="btn btn-ghost" *ngIf="form.receiptUrl" (click)="form.receiptUrl = ''">Remove</button>
          </div>
          <input class="input" placeholder="Or paste a receipt URL / data URL" [(ngModel)]="form.receiptUrl" />
        </div>
        <label class="row"><input type="checkbox" [(ngModel)]="form.isRecurring" /> Recurring</label>
        <div class="grid2" *ngIf="form.isRecurring">
          <div><label>Frequency</label>
            <select class="select" [(ngModel)]="form.frequency">
              <option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="annually">Annually</option>
            </select>
          </div>
          <div><label>Next due</label><input class="input" type="date" [(ngModel)]="form.nextDue" /></div>
        </div>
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
    .search { flex: 1; min-width: 140px; }
    .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-bottom: 16px; }
    .sum { padding: 12px 14px; }
    .sum-label { color: var(--muted); font-size: 13px; }
    .sum-value { font-size: 22px; font-weight: 700; margin-top: 4px; }
    .sum-value.small { font-size: 15px; }
    .table .amount { text-align: right; white-space: nowrap; }
    .badge { padding: 2px 8px; border-radius: 999px; background: var(--primary-soft); color: var(--primary); font-size: 11px; font-weight: 600; text-transform: capitalize; }
    .link { color: var(--primary); font-weight: 600; }
    .small { font-size: 12px; }
    .btn.small { padding: 4px 8px; }
    .total { font-size: 16px; }
    .empty { color: var(--muted); padding: 16px 0; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .loading { color: var(--muted); padding: 30px; text-align: center; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 480px; max-height: 90vh; overflow-y: auto; padding: 20px; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
    .img-picker { display: flex; flex-direction: column; gap: 10px; }
    .img-preview { width: 100%; height: 130px; border-radius: 12px; border: 1px solid var(--border); background-size: cover; background-repeat: no-repeat; background-position: center; background-color: var(--bg); display: grid; place-items: center; color: var(--muted); }
    .img-actions { display: flex; gap: 10px; }
    .file-btn { cursor: pointer; }
  `],
})
export class AccountingComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  expenses = signal<Expense[]>([]);
  customCategories = signal<ExpenseCategory[]>([]);
  search = signal('');
  filterCategory = 'all';
  from = '';
  to = '';
  loading = signal(true);
  error = signal<string | null>(null);
  openModal = signal(false);
  money = formatKina;
  date = formatDate;

  form: { id?: string; category: string; amount: number; note: string; receiptUrl: string; isRecurring: boolean; frequency: 'weekly' | 'monthly' | 'annually'; nextDue: string } = {
    category: 'Supplies', amount: 0, note: '', receiptUrl: '', isRecurring: false, frequency: 'monthly', nextDue: '',
  };

  categoryNames = computed(() => {
    const set = new Set<string>([...DEFAULT_CATEGORIES, ...this.customCategories().map((c) => c.name), ...this.expenses().map((e) => e.category)]);
    return [...set];
  });

  filtered = computed(() => {
    const fc = this.filterCategory;
    const q = this.search().trim().toLowerCase();
    const fromT = this.from ? new Date(`${this.from}T00:00:00`).getTime() : 0;
    const toT = this.to ? new Date(`${this.to}T23:59:59.999`).getTime() : Infinity;
    return this.expenses().filter((e) => {
      if (fc !== 'all' && e.category !== fc) return false;
      const t = new Date(e.createdAt).getTime();
      if (t < fromT || t > toT) return false;
      if (!q) return true;
      return (e.note ?? '').toLowerCase().includes(q) || e.category.toLowerCase().includes(q);
    });
  });

  sumFiltered = computed(() => this.filtered().reduce((s, e) => s + Number(e.amount || 0), 0));
  monthTotal = computed(() => {
    const now = new Date();
    return this.expenses().filter((e) => { const d = new Date(e.createdAt); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }).reduce((s, e) => s + Number(e.amount || 0), 0);
  });
  topCategory = computed(() => {
    const map = new Map<string, number>();
    for (const e of this.filtered()) map.set(e.category, (map.get(e.category) ?? 0) + Number(e.amount));
    const top = [...map.entries()].sort((a, b) => b[1] - a[1])[0];
    return top ? top[0] : '—';
  });

  ngOnInit(): void { this.load(); this.loadCategories(); }
  load(silent = false): void {
    if (!silent) this.loading.set(true);
    this.api.get<Expense[]>('/api/accounting/expenses').subscribe({
      next: (e) => { this.expenses.set(e); this.loading.set(false); },
      error: (err) => { this.error.set(err?.error?.error ?? 'Failed to load expenses'); this.loading.set(false); },
    });
  }
  loadCategories(): void {
    this.api.get<ExpenseCategory[]>('/api/accounting/categories').subscribe({ next: (c) => this.customCategories.set(c), error: () => undefined });
  }

  open(e?: Expense): void {
    this.form = e
      ? { id: e.id, category: e.category, amount: e.amount, note: e.note ?? '', receiptUrl: e.receiptUrl ?? '', isRecurring: e.isRecurring ?? false, frequency: (e.frequency as 'weekly' | 'monthly' | 'annually') ?? 'monthly', nextDue: e.nextDue ? e.nextDue.slice(0, 10) : '' }
      : { category: this.categoryNames()[0] ?? 'Supplies', amount: 0, note: '', receiptUrl: '', isRecurring: false, frequency: 'monthly', nextDue: '' };
    this.openModal.set(true);
    this.error.set(null);
  }
  close(): void { this.openModal.set(false); }

  async addCategory(): Promise<void> {
    const name = await this.dialog.prompt({ title: 'New category', message: 'Category name', placeholder: 'e.g. Marketing' });
    if (!name || !name.trim()) return;
    this.api.post('/api/accounting/categories', { name: name.trim() }).subscribe({
      next: () => { this.form.category = name.trim(); this.loadCategories(); },
      error: (e) => this.error.set(e?.error?.error ?? 'Failed'),
    });
  }

  onFile(evt: Event): void {
    const input = evt.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { this.error.set('Please select an image file'); return; }
    if (file.size > 8 * 1024 * 1024) { this.error.set('Image must be 8MB or smaller'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 1024;
        let width = img.width; let height = img.height;
        if (width > max || height > max) {
          if (width >= height) { height = Math.round((height * max) / width); width = max; }
          else { width = Math.round((width * max) / height); height = max; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) { this.form.receiptUrl = String(reader.result); return; }
        ctx.drawImage(img, 0, 0, width, height);
        this.form.receiptUrl = canvas.toDataURL('image/jpeg', 0.82);
        this.error.set(null);
      };
      img.onerror = () => this.error.set('Could not read that image');
      img.src = String(reader.result);
    };
    reader.onerror = () => this.error.set('Could not read that file');
    reader.readAsDataURL(file);
    input.value = '';
  }

  save(): void {
    const body = {
      category: this.form.category, amount: Number(this.form.amount), note: this.form.note || null,
      receiptUrl: this.form.receiptUrl || null, isRecurring: this.form.isRecurring,
      frequency: this.form.isRecurring ? this.form.frequency : 'none',
      nextDue: this.form.isRecurring && this.form.nextDue ? this.form.nextDue : null,
    };
    const req = this.form.id ? this.api.put(`/api/accounting/expenses/${this.form.id}`, body) : this.api.post('/api/accounting/expenses', body);
    req.subscribe({
      next: () => { this.close(); this.load(true); },
      error: (e) => this.error.set(e.error?.error ?? 'Failed'),
    });
  }

  async remove(e: Expense): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete expense', message: `Delete ${e.category} expense of K${e.amount}?`, danger: true }))) return;
    this.api.delete(`/api/accounting/expenses/${e.id}`).subscribe({ next: () => this.load(true) });
  }

  exportCsv(): void {
    const head = ['Date', 'Category', 'Note', 'Amount', 'Recurring'];
    const body = this.filtered().map((e) => [e.createdAt, e.category, (e.note ?? '').replace(/,/g, ' '), e.amount, e.isRecurring ? e.frequency ?? 'yes' : 'no'].join(','));
    const csv = [head.join(','), ...body].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'expenses.csv'; a.click();
    URL.revokeObjectURL(url);
  }
}