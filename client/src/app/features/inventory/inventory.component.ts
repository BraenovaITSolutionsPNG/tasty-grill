import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Ingredient, StockMovement } from '../../core/models';
import { formatKina, formatDateTime } from '../../core/format';
import { DialogService } from '../../shared/dialog.service';
import { IconComponent } from '../../shared/icon.component';
import { downloadCsv } from '../../shared/csv';

@Component({
  selector: 'kai-inventory',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Inventory</h1>
      <div class="row">
        <input class="input search" placeholder="Search name or SKU…" [(ngModel)]="search" />
        <button class="btn" (click)="exportCsv()" [disabled]="filtered().length === 0"><kai-icon name="reports"></kai-icon></button>
        <button class="btn btn-primary" (click)="open()"><kai-icon name="inventory"></kai-icon> Add ingredient</button>
      </div>
    </div>

    <div class="summary">
      <div class="kai-card sum"><div class="sum-label">Ingredients</div><div class="sum-value">{{ items().length }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Low Stock</div><div class="sum-value">{{ lowCount() }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Stock Value</div><div class="sum-value">{{ money(stockValue()) }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Suppliers</div><div class="sum-value">{{ supplierCount() }}</div></div>
    </div>

    <div class="tabs">
      <button class="tab" [class.active]="!lowOnly()" (click)="lowOnly.set(false)">All</button>
      <button class="tab" [class.active]="lowOnly()" (click)="lowOnly.set(true)">Low stock</button>
    </div>

    <p class="error" *ngIf="error()">{{ error() }}</p>
    <div class="loading" *ngIf="loading()">Loading…</div>

    <div class="kai-card" style="padding:8px 16px" *ngIf="!loading()">
      <table class="table">
        <thead><tr><th>Name</th><th>SKU</th><th>Stock</th><th>Reorder</th><th class="amount">Unit Cost</th><th class="amount">Value</th><th>Supplier</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let i of filtered()" [class.low]="i.currentStock <= i.reorderLevel">
            <td>{{ i.name }}<div class="muted small">{{ i.unit }}</div></td>
            <td>{{ i.sku || '—' }}</td>
            <td>{{ i.currentStock }}</td>
            <td>{{ i.reorderLevel }}</td>
            <td class="amount">{{ money(i.unitCost ?? 0) }}</td>
            <td class="amount">{{ money(i.value ?? 0) }}</td>
            <td>{{ i.supplier || '—' }}</td>
            <td class="row">
              <button class="btn small" (click)="restock(i)">Restock</button>
              <button class="btn btn-ghost small" (click)="adjust(i)">Set</button>
              <button class="btn btn-ghost small" (click)="history(i)">Log</button>
              <button class="btn btn-ghost small" (click)="open(i)">Edit</button>
              <button class="btn btn-ghost small" (click)="remove(i)">Del</button>
            </td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="filtered().length === 0">No ingredients.</p>
    </div>

    <div class="overlay" *ngIf="openModal()" (click)="close()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <h3>{{ form.id ? 'Edit ingredient' : 'Add ingredient' }}</h3>
        <div class="grid2">
          <div><label>Name</label><input class="input" [(ngModel)]="form.name" /></div>
          <div><label>SKU</label><input class="input" [(ngModel)]="form.sku" /></div>
          <div><label>Unit</label><input class="input" [(ngModel)]="form.unit" /></div>
          <div><label>Unit cost (K)</label><input class="input" type="number" [(ngModel)]="form.unitCost" /></div>
          <div><label>Current stock</label><input class="input" type="number" [(ngModel)]="form.currentStock" /></div>
          <div><label>Reorder level</label><input class="input" type="number" [(ngModel)]="form.reorderLevel" /></div>
        </div>
        <label>Supplier</label><input class="input" [(ngModel)]="form.supplier" />
        <p class="error" *ngIf="error()">{{ error() }}</p>
        <div class="row" style="margin-top:14px; justify-content:flex-end">
          <button class="btn btn-ghost" (click)="close()">Cancel</button>
          <button class="btn btn-primary" (click)="save()">Save</button>
        </div>
      </div>
    </div>

    <div class="overlay" *ngIf="historyItem() as i" (click)="closeHistory()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <div class="row spread"><h3 style="margin:0">{{ i.name }} · Stock log</h3><button class="btn btn-ghost small" (click)="closeHistory()"><kai-icon name="close"></kai-icon></button></div>
        <div class="mov" *ngFor="let m of movements()">
          <span class="badge" [class.neg]="m.quantity < 0">{{ m.type }}</span>
          <span class="grow">{{ m.note || '—' }}</span>
          <span [class.pos]="m.quantity >= 0" [class.neg]="m.quantity < 0">{{ m.quantity >= 0 ? '+' : '' }}{{ m.quantity }}</span>
          <span class="muted small">{{ m.balanceAfter }} · {{ dt(m.createdAt) }}</span>
        </div>
        <p class="muted small" *ngIf="movements().length === 0">No movements.</p>
      </div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .search { flex: 1; min-width: 160px; }
    .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; margin-bottom: 16px; }
    .sum { padding: 12px 14px; }
    .sum-label { color: var(--muted); font-size: 13px; }
    .sum-value { font-size: 22px; font-weight: 700; margin-top: 4px; }
    .tabs { display: flex; gap: 8px; margin-bottom: 16px; }
    .tab { padding: 8px 16px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-weight: 600; color: var(--text); cursor: pointer; }
    .tab.active { background: var(--primary); color: #fff; border-color: var(--primary); box-shadow: 0 4px 12px rgba(185,28,28,.25); }
    .table .amount { text-align: right; white-space: nowrap; }
    tr.low { background: #fff7ed; }
    .badge { padding: 2px 8px; border-radius: 999px; background: #dcfce7; color: #15803d; font-size: 11px; font-weight: 600; text-transform: capitalize; }
    .badge.neg { background: #fee2e2; color: #b91c1c; }
    .pos { color: var(--success); font-weight: 600; }
    .neg { color: var(--danger); font-weight: 600; }
    .small { font-size: 12px; }
    .btn.small { padding: 4px 8px; }
    .row { gap: 6px; flex-wrap: wrap; }
    .empty { text-align: center; padding: 24px 0; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .loading { color: var(--muted); padding: 30px; text-align: center; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 480px; max-height: 90vh; overflow-y: auto; padding: 20px; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
    .mov { display: flex; align-items: center; gap: 8px; padding: 8px 0; border-bottom: 1px solid var(--border); font-size: 13px; }
    .mov:last-child { border-bottom: none; }
    .grow { flex: 1; }
    .btn-danger { background: var(--danger); color: #fff; border-color: var(--danger); }
    @media (max-width: 640px) { .grid2 { grid-template-columns: 1fr; } }
  `],
})
export class InventoryComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  items = signal<Ingredient[]>([]);
  search = signal('');
  lowOnly = signal(false);
  loading = signal(true);
  error = signal<string | null>(null);
  openModal = signal(false);
  historyItem = signal<Ingredient | null>(null);
  movements = signal<StockMovement[]>([]);
  dt = formatDateTime;
  money = formatKina;

  form: { id?: string; name: string; sku: string; supplier: string; unit: string; unitCost: number; currentStock: number; reorderLevel: number } = {
    name: '', sku: '', supplier: '', unit: 'unit', unitCost: 0, currentStock: 0, reorderLevel: 0,
  };

  filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.items().filter((i) => (!this.lowOnly() || i.currentStock <= i.reorderLevel) && (!q || i.name.toLowerCase().includes(q) || String(i.sku ?? '').toLowerCase().includes(q)));
  });
  lowCount = computed(() => this.items().filter((i) => i.currentStock <= i.reorderLevel).length);
  stockValue = computed(() => this.items().reduce((s, i) => s + Number(i.value ?? 0), 0));
  supplierCount = computed(() => new Set(this.items().map((i) => i.supplier).filter(Boolean)).size);

  ngOnInit(): void { this.load(); }

  load(silent = false): void {
    if (!silent) this.loading.set(true);
    this.error.set(null);
    this.api.get<Ingredient[]>('/api/inventory/ingredients').subscribe({
      next: (i) => { this.items.set(i); this.loading.set(false); },
      error: (e) => { this.error.set(e?.error?.error ?? 'Failed'); this.loading.set(false); },
    });
  }

  open(i?: Ingredient): void {
    this.form = i
      ? { id: i.id, name: i.name, sku: i.sku ?? '', supplier: i.supplier ?? '', unit: i.unit, unitCost: i.unitCost ?? 0, currentStock: i.currentStock, reorderLevel: i.reorderLevel }
      : { name: '', sku: '', supplier: '', unit: 'unit', unitCost: 0, currentStock: 0, reorderLevel: 0 };
    this.error.set(null);
    this.openModal.set(true);
  }
  close(): void { this.openModal.set(false); }

  save(): void {
    const body = {
      name: this.form.name, sku: this.form.sku || null, supplier: this.form.supplier || null, unit: this.form.unit,
      unitCost: Number(this.form.unitCost ?? 0), currentStock: Number(this.form.currentStock ?? 0), reorderLevel: Number(this.form.reorderLevel ?? 0),
    };
    const req = this.form.id ? this.api.put(`/api/inventory/ingredients/${this.form.id}`, body) : this.api.post('/api/inventory/ingredients', body);
    req.subscribe({ next: () => { this.close(); this.load(true); }, error: (e) => this.error.set(e.error?.error ?? 'Failed') });
  }

  async restock(i: Ingredient): Promise<void> {
    const q = await this.dialog.prompt({ title: 'Restock', message: `Restock ${i.name} by how much?`, defaultValue: '10', inputType: 'number' });
    if (q === null || q.trim() === '') return;
    this.api.post('/api/inventory/restock', { ingredientId: i.id, quantity: Number(q) }).subscribe({ next: () => this.load(true), error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }
  async adjust(i: Ingredient): Promise<void> {
    const q = await this.dialog.prompt({ title: 'Set stock', message: `Set ${i.name} stock to (current ${i.currentStock})`, defaultValue: String(i.currentStock), inputType: 'number' });
    if (q === null || q.trim() === '') return;
    this.api.post('/api/inventory/adjust', { ingredientId: i.id, quantity: Number(q) }).subscribe({ next: () => this.load(true), error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }

  history(i: Ingredient): void {
    this.historyItem.set(i);
    this.api.get<StockMovement[]>(`/api/inventory/movements?ingredientId=${i.id}`).subscribe({ next: (m) => this.movements.set(m), error: () => this.movements.set([]) });
  }
  closeHistory(): void { this.historyItem.set(null); this.movements.set([]); }

  async remove(i: Ingredient): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete ingredient', message: `Delete ${i.name}?`, danger: true }))) return;
    this.api.delete(`/api/inventory/ingredients/${i.id}`).subscribe({ next: () => this.load(true) });
  }

  exportCsv(): void {
    const head = ['Name', 'SKU', 'Unit', 'Stock', 'Reorder', 'UnitCost', 'Value', 'Supplier'];
    const body = this.filtered().map((i) => [i.name, i.sku ?? '', i.unit, i.currentStock, i.reorderLevel, i.unitCost ?? 0, i.value ?? 0, i.supplier ?? '']);
    downloadCsv('inventory.csv', [head, ...body]);
  }
}