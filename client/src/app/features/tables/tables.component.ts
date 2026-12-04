import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { DiningTable } from '../../core/models';
import { formatKina, formatDateTime } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';
import { DialogService } from '../../shared/dialog.service';

type Status = 'available' | 'occupied' | 'reserved';

@Component({
  selector: 'kai-tables',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Tables</h1>
      <div class="row">
        <input #searchEl class="input search" placeholder="Search label…  (F2)" [(ngModel)]="search" />
        <button class="btn" (click)="toggleView()"><kai-icon name="tables"></kai-icon> {{ view() === 'grid' ? 'Floor plan' : 'Grid' }}</button>
      </div>
    </div>

    <div class="add-bar">
      <input class="input" placeholder="Label (e.g. T04)" [(ngModel)]="label" style="max-width:160px" />
      <input class="input" type="number" placeholder="Capacity" [(ngModel)]="capacity" style="max-width:110px" />
      <button class="btn btn-primary" (click)="add()"><kai-icon name="tables"></kai-icon> Add table</button>
    </div>

    <p class="error" *ngIf="error()">{{ error() }}</p>

    <div class="tabs">
      <button class="tab" [class.active]="filter() === 'all'" (click)="setFilter('all')">All <span class="c">{{ tables().length }}</span></button>
      <button class="tab" [class.active]="filter() === 'available'" (click)="setFilter('available')">Available <span class="c">{{ count('available') }}</span></button>
      <button class="tab" [class.active]="filter() === 'occupied'" (click)="setFilter('occupied')">Occupied <span class="c">{{ count('occupied') }}</span></button>
      <button class="tab" [class.active]="filter() === 'reserved'" (click)="setFilter('reserved')">Reserved <span class="c">{{ count('reserved') }}</span></button>
    </div>

    <div class="loading" *ngIf="loading()">Loading…</div>

    <div class="grid-tables" *ngIf="!loading() && view() === 'grid'">
      <div class="kai-card table-card" *ngFor="let t of filtered()" [class.occupied]="t.status === 'occupied'" [class.reserved]="t.status === 'reserved'">
        <div class="row spread">
          <div class="t-label">{{ t.label }}</div>
          <span class="badge" [class.b-occupied]="t.status === 'occupied'" [class.b-reserved]="t.status === 'reserved'">{{ t.status }}</span>
        </div>
        <div class="muted">Seats {{ t.capacity }}<span *ngIf="t.guests"> · {{ t.guests }} guests</span></div>
        <div class="active-order" *ngIf="t.activeOrder; else noOrder">
          <div class="row spread"><strong>#{{ t.activeOrder.orderNumber }}</strong><span class="timer" [class.hot]="waitMin(t) >= 20">{{ waitMin(t) }}m</span></div>
          <div class="muted">{{ money(t.activeOrder.total) }}</div>
        </div>
        <ng-template #noOrder><div class="muted">No active order</div></ng-template>
        <div class="status-btns">
          <button class="sbtn" [class.on]="t.status === 'available'" (click)="setStatus(t, 'available')">Free</button>
          <button class="sbtn" [class.on]="t.status === 'occupied'" (click)="setStatus(t, 'occupied')">Occ</button>
          <button class="sbtn" [class.on]="t.status === 'reserved'" (click)="setStatus(t, 'reserved')">Res</button>
        </div>
        <div class="row spread" style="margin-top:8px">
          <button class="btn btn-ghost small" (click)="openEdit(t)">Edit</button>
          <button class="btn btn-ghost small" (click)="remove(t)">Delete</button>
        </div>
      </div>
      <p class="muted empty" *ngIf="filtered().length === 0">No tables match.</p>
    </div>

    <div class="floor" #floor *ngIf="!loading() && view() === 'floor'">
      <div class="table-card floor-card" *ngFor="let t of filtered(); let i = index"
           [class.occupied]="t.status === 'occupied'" [class.reserved]="t.status === 'reserved'"
           [style.left.px]="cardPos(t, i).x" [style.top.px]="cardPos(t, i).y"
           (pointerdown)="startDrag(t, $event)">
        <div class="t-label">{{ t.label }}</div>
        <div class="muted small">{{ t.status }}</div>
        <div class="muted small" *ngIf="t.activeOrder">#{{ t.activeOrder.orderNumber }}</div>
      </div>
      <p class="muted empty" *ngIf="filtered().length === 0">No tables match.</p>
    </div>

    <div class="overlay" *ngIf="editing() as t" (click)="closeEdit()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <div class="row spread"><h3 style="margin:0">Edit {{ t.label }}</h3><button class="btn btn-ghost small" (click)="closeEdit()"><kai-icon name="close"></kai-icon></button></div>
        <label>Label</label><input class="input" [(ngModel)]="form.label" />
        <label>Capacity</label><input class="input" type="number" [(ngModel)]="form.capacity" />
        <label>Guests seated</label><input class="input" type="number" [(ngModel)]="form.guests" />
        <label>Status</label>
        <select class="select" [(ngModel)]="form.status">
          <option value="available">Available</option><option value="occupied">Occupied</option><option value="reserved">Reserved</option>
        </select>
        <p class="error" *ngIf="error()">{{ error() }}</p>
        <div class="history" *ngIf="t.statusHistory?.length">
          <h4>Status history</h4>
          <div class="hrow" *ngFor="let h of t.statusHistory"><span class="badge">{{ h.status }}</span><span class="muted">{{ dt(h.at) }}</span></div>
        </div>
        <div class="row" style="margin-top:14px; justify-content:flex-end">
          <button class="btn btn-ghost" (click)="closeEdit()">Cancel</button>
          <button class="btn btn-primary" (click)="saveEdit(t)">Save</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .search { flex: 1; min-width: 160px; }
    .add-bar { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 16px; }
    .tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
    .tab { padding: 8px 16px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-weight: 600; color: var(--text); cursor: pointer; transition: background .15s, color .15s, border-color .15s; }
    .tab:hover { border-color: var(--primary); color: var(--primary); }
    .tab.active { background: var(--primary); color: #fff; border-color: var(--primary); box-shadow: 0 4px 12px rgba(185,28,28,.25); }
    .tab .c { opacity: .7; font-weight: 500; }
    .grid-tables { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 16px; }
    .table-card { padding: 14px; border-left: 4px solid var(--success); }
    .table-card.occupied { border-left-color: var(--danger); }
    .table-card.reserved { border-left-color: var(--warning); }
    .t-label { font-size: 20px; font-weight: 700; }
    .badge { padding: 2px 8px; border-radius: 999px; background: #dcfce7; color: #15803d; font-size: 11px; font-weight: 600; text-transform: capitalize; }
    .badge.b-occupied { background: #fee2e2; color: #b91c1c; }
    .badge.b-reserved { background: #fef3c7; color: #b45309; }
    .active-order { background: var(--bg); border-radius: 8px; padding: 8px; margin: 8px 0; }
    .timer { font-weight: 700; color: var(--primary); }
    .timer.hot { color: var(--danger); }
    .status-btns { display: flex; gap: 6px; margin-top: 8px; }
    .sbtn { flex: 1; padding: 4px 0; border-radius: 6px; border: 1px solid var(--border); background: var(--surface); font-size: 12px; font-weight: 600; cursor: pointer; }
    .sbtn.on { background: var(--primary); color: #fff; border-color: var(--primary); }
    .small { padding: 4px 8px; font-size: 12px; }
    .empty { text-align: center; padding: 24px 0; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .loading { color: var(--muted); padding: 30px; text-align: center; }
    .floor { position: relative; height: 520px; background: var(--surface); border: 1px solid var(--border); border-radius: 14px; overflow: hidden; }
    .floor-card { position: absolute; width: 110px; height: 80px; cursor: grab; touch-action: none; user-select: none; text-align: center; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 420px; max-height: 88vh; overflow-y: auto; padding: 20px; }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
    .history { border-top: 1px solid var(--border); margin-top: 14px; padding-top: 12px; }
    .history h4 { margin: 0 0 8px; font-size: 14px; }
    .hrow { display: flex; align-items: center; gap: 8px; padding: 2px 0; }
    .btn-danger { background: var(--danger); color: #fff; border-color: var(--danger); }
  `],
})
export class TablesComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  tables = signal<DiningTable[]>([]);
  filter = signal<'all' | Status>('all');
  search = signal('');
  view = signal<'grid' | 'floor'>('grid');
  loading = signal(true);
  error = signal<string | null>(null);
  editing = signal<DiningTable | null>(null);
  label = '';
  capacity = 4;
  form = { label: '', capacity: 4, guests: 0, status: 'available' as Status };
  now = signal(Date.now());
  dragging = signal<{ id: string; x: number; y: number } | null>(null);
  private floorEl = viewChild<ElementRef<HTMLDivElement>>('floor');
  private searchEl = viewChild<ElementRef<HTMLInputElement>>('searchEl');

  money = formatKina;
  dt = formatDateTime;

  filtered = computed(() => {
    const f = this.filter();
    const q = this.search().trim().toLowerCase();
    return this.tables().filter((t) => (f === 'all' || t.status === f) && (!q || t.label.toLowerCase().includes(q)));
  });

  ngOnInit(): void {
    this.load();
    window.setInterval(() => this.now.set(Date.now()), 30000);
    window.addEventListener('keydown', this.onKey);
  }

  private onKey = (e: KeyboardEvent) => {
    if (e.key === 'F2') { e.preventDefault(); this.searchEl()?.nativeElement.focus(); }
    if (e.key === 'Escape') this.editing.set(null);
  };

  load(silent = false): void {
    if (!silent) this.loading.set(true);
    this.error.set(null);
    this.api.get<DiningTable[]>('/api/tables').subscribe({
      next: (t) => { this.tables.set(t); this.loading.set(false); },
      error: (e) => { this.error.set(e?.error?.error ?? 'Failed to load tables'); this.loading.set(false); },
    });
  }

  count(s: Status): number { return this.tables().filter((t) => t.status === s).length; }
  setFilter(f: 'all' | Status): void { this.filter.set(f); }
  toggleView(): void { this.view.set(this.view() === 'grid' ? 'floor' : 'grid'); }
  waitMin(t: DiningTable): number {
    if (!t.activeOrder) return 0;
    return Math.max(0, Math.floor((this.now() - new Date(t.activeOrder.createdAt).getTime()) / 60000));
  }

  add(): void {
    if (!this.label.trim()) return;
    this.api.post('/api/tables', { label: this.label, capacity: Number(this.capacity) }).subscribe({
      next: () => { this.label = ''; this.load(true); },
      error: (e) => this.error.set(e?.error?.error ?? 'Failed to add table'),
    });
  }

  setStatus(t: DiningTable, status: Status): void {
    if (t.status === status) return;
    this.api.put(`/api/tables/${t.id}`, { status }).subscribe({ next: () => this.load(true), error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }

  openEdit(t: DiningTable): void {
    this.editing.set(t);
    this.form = { label: t.label, capacity: t.capacity, guests: t.guests ?? 0, status: t.status };
    this.error.set(null);
  }
  closeEdit(): void { this.editing.set(null); }
  saveEdit(t: DiningTable): void {
    this.api.put(`/api/tables/${t.id}`, this.form).subscribe({
      next: () => { this.closeEdit(); this.load(true); },
      error: (e) => this.error.set(e?.error?.error ?? 'Failed to save'),
    });
  }

  async remove(t: DiningTable): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete table', message: `Delete ${t.label}?`, danger: true }))) return;
    this.api.delete(`/api/tables/${t.id}`).subscribe({ next: () => this.load(true) });
  }

  cardPos(t: DiningTable, i: number): { x: number; y: number } {
    const d = this.dragging();
    if (d && d.id === t.id) return { x: d.x, y: d.y };
    if (t.positionX || t.positionY) return { x: t.positionX, y: t.positionY };
    return { x: (i % 4) * 130 + 10, y: Math.floor(i / 4) * 100 + 10 };
  }

  startDrag(t: DiningTable, e: PointerEvent): void {
    if (this.view() !== 'floor') return;
    e.preventDefault();
    const rect = this.floorEl()?.nativeElement.getBoundingClientRect();
    if (!rect) return;
    const move = (ev: PointerEvent) => {
      const x = Math.max(0, Math.min(rect.width - 110, ev.clientX - rect.left - 55));
      const y = Math.max(0, Math.min(rect.height - 80, ev.clientY - rect.top - 40));
      this.dragging.set({ id: t.id, x, y });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      const d = this.dragging();
      this.dragging.set(null);
      if (d) this.api.put(`/api/tables/${t.id}`, { positionX: Math.round(d.x), positionY: Math.round(d.y) }).subscribe({ next: () => this.load(true) });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
}