import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Category } from '../../core/models';
import { DialogService } from '../../shared/dialog.service';

@Component({
  selector: 'kai-categories',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Categories</h1>
    </div>
    <div class="kai-card" style="padding:16px; margin-bottom:16px">
      <div class="row">
        <input class="input" placeholder="New category name" [(ngModel)]="name" (keydown.enter)="add()" />
        <button class="btn btn-primary" (click)="add()">Add</button>
      </div>
      <p class="error" *ngIf="error()">{{ error() }}</p>
    </div>
    <div class="kai-card" style="padding:8px 16px">
      <table class="table">
        <thead><tr><th>Name</th><th>Order</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let c of categories()">
            <td>
              <input class="input" *ngIf="editing() === c.id" [(ngModel)]="editName" />
              <span *ngIf="editing() !== c.id">{{ c.name }}</span>
            </td>
            <td>{{ c.sortOrder }}</td>
            <td class="row">
              <ng-container *ngIf="editing() === c.id; else actions">
                <button class="btn" (click)="save(c)">Save</button>
                <button class="btn btn-ghost" (click)="cancel()">Cancel</button>
              </ng-container>
              <ng-template #actions>
                <button class="btn btn-ghost" (click)="startEdit(c)">Edit</button>
                <button class="btn btn-ghost" (click)="remove(c)">Delete</button>
              </ng-template>
            </td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="categories().length === 0">No categories yet.</p>
    </div>
  `,
  styles: [`h1 { font-size: 24px; } .error { color: var(--danger); font-size: 13px; min-height: 16px; }`],
})
export class CategoriesComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  categories = signal<Category[]>([]);
  name = '';
  editing = signal<string | null>(null);
  editName = '';
  error = signal<string | null>(null);

  ngOnInit(): void { this.load(); }
  load(): void { this.api.get<Category[]>('/api/categories').subscribe((c) => this.categories.set(c)); }

  add(): void {
    if (!this.name.trim()) return;
    this.api.post<Category>('/api/categories', { name: this.name, sortOrder: this.categories().length + 1 }).subscribe({
      next: () => { this.name = ''; this.load(); },
      error: (e) => this.error.set(e.error?.error ?? 'Failed'),
    });
  }
  startEdit(c: Category): void { this.editing.set(c.id); this.editName = c.name; }
  cancel(): void { this.editing.set(null); }
  save(c: Category): void {
    this.api.put(`/api/categories/${c.id}`, { name: this.editName }).subscribe({
      next: () => { this.editing.set(null); this.load(); },
      error: (e) => this.error.set(e.error?.error ?? 'Failed'),
    });
  }
  async remove(c: Category): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete category', message: `Delete ${c.name}?`, danger: true }))) return;
    this.api.delete(`/api/categories/${c.id}`).subscribe({ next: () => this.load() });
  }
}