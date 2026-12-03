import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Ingredient } from '../../core/models';
import { DialogService } from '../../shared/dialog.service';

@Component({
  selector: 'kai-inventory',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Inventory</h1>
    </div>
    <div class="kai-card" style="padding:16px; margin-bottom:16px">
      <div class="row">
        <input class="input" placeholder="Ingredient name" [(ngModel)]="name" />
        <input class="input" placeholder="Unit (kg/l/unit)" [(ngModel)]="unit" style="max-width:140px" />
        <input class="input" type="number" placeholder="Stock" [(ngModel)]="stock" style="max-width:100px" />
        <input class="input" type="number" placeholder="Reorder" [(ngModel)]="reorder" style="max-width:100px" />
        <button class="btn btn-primary" (click)="add()">Add</button>
      </div>
    </div>
    <div class="kai-card" style="padding:8px 16px">
      <table class="table">
        <thead><tr><th>Name</th><th>Unit</th><th>Stock</th><th>Reorder</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let i of items()" [class.low]="i.currentStock <= i.reorderLevel">
            <td>{{ i.name }}</td><td>{{ i.unit }}</td><td>{{ i.currentStock }}</td><td>{{ i.reorderLevel }}</td>
            <td class="row">
              <button class="btn btn-ghost small" (click)="restock(i)">Restock</button>
              <button class="btn btn-ghost small" (click)="remove(i)">Delete</button>
            </td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="items().length === 0">No ingredients yet.</p>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .low td { color: var(--danger); font-weight: 600; }
    .small { padding: 4px 8px; font-size: 12px; }
    input[type=number] { max-width: 110px; }
  `],
})
export class InventoryComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  items = signal<Ingredient[]>([]);
  name = '';
  unit = '';
  stock = 0;
  reorder = 0;

  ngOnInit(): void { this.load(); }
  load(): void { this.api.get<Ingredient[]>('/api/inventory/ingredients').subscribe((i) => this.items.set(i)); }

  add(): void {
    this.api.post('/api/inventory/ingredients', {
      name: this.name, unit: this.unit, currentStock: Number(this.stock), reorderLevel: Number(this.reorder),
    }).subscribe({ next: () => { this.name = ''; this.unit = ''; this.stock = 0; this.reorder = 0; this.load(); } });
  }
  async restock(i: Ingredient): Promise<void> {
    const q = await this.dialog.prompt({ title: 'Restock', message: `Restock ${i.name} by how much?`, defaultValue: '10', inputType: 'number' });
    if (q === null || q.trim() === '') return;
    this.api.post('/api/inventory/restock', { ingredientId: i.id, quantity: Number(q) }).subscribe({ next: () => this.load() });
  }
  async remove(i: Ingredient): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete ingredient', message: `Delete ${i.name}?`, danger: true }))) return;
    this.api.delete(`/api/inventory/ingredients/${i.id}`).subscribe({ next: () => this.load() });
  }
}