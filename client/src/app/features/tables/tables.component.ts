import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { DiningTable } from '../../core/models';
import { DialogService } from '../../shared/dialog.service';

@Component({
  selector: 'kai-tables',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Tables</h1>
      <div class="row">
        <input class="input" placeholder="Label (e.g. T04)" [(ngModel)]="label" style="width:140px" />
        <input class="input" type="number" placeholder="Capacity" [(ngModel)]="capacity" style="width:100px" />
        <button class="btn btn-primary" (click)="add()">Add table</button>
      </div>
    </div>
    <div class="grid-tables">
      <div class="kai-card table-card" *ngFor="let t of tables()" [class.occupied]="t.status === 'occupied'"
           [class.reserved]="t.status === 'reserved'" (click)="cycle(t)">
        <div class="t-label">{{ t.label }}</div>
        <div class="t-status">{{ t.status }}</div>
        <div class="muted">Seats {{ t.capacity }}</div>
        <button class="btn btn-ghost small" (click)="$event.stopPropagation(); remove(t)">Delete</button>
      </div>
    </div>
    <p class="muted" *ngIf="tables().length === 0">No tables yet. Add one above.</p>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .grid-tables { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 16px; }
    .table-card { padding: 16px; cursor: pointer; border-left: 4px solid var(--success); text-align: center; }
    .table-card.occupied { border-left-color: var(--danger); }
    .table-card.reserved { border-left-color: var(--warning); }
    .t-label { font-size: 22px; font-weight: 700; }
    .t-status { text-transform: capitalize; font-weight: 600; }
    .small { padding: 4px 8px; font-size: 12px; }
  `],
})
export class TablesComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  tables = signal<DiningTable[]>([]);
  label = '';
  capacity = 4;

  ngOnInit(): void { this.load(); }
  load(): void { this.api.get<DiningTable[]>('/api/tables').subscribe((t) => this.tables.set(t)); }

  add(): void {
    if (!this.label.trim()) return;
    this.api.post('/api/tables', { label: this.label, capacity: Number(this.capacity) }).subscribe({
      next: () => { this.label = ''; this.load(); },
    });
  }
  cycle(t: DiningTable): void {
    const order = ['available', 'occupied', 'reserved'] as const;
    const next = order[(order.indexOf(t.status) + 1) % order.length];
    this.api.put(`/api/tables/${t.id}`, { status: next }).subscribe({ next: () => this.load() });
  }
  async remove(t: DiningTable): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete table', message: `Delete ${t.label}?`, danger: true }))) return;
    this.api.delete(`/api/tables/${t.id}`).subscribe({ next: () => this.load() });
  }
}