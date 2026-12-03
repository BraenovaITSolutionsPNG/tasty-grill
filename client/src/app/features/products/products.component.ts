import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Product, Category } from '../../core/models';
import { formatKina } from '../../core/format';
import { DialogService } from '../../shared/dialog.service';

@Component({
  selector: 'kai-products',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Products</h1>
      <button class="btn btn-primary" (click)="open()">+ New product</button>
    </div>
    <div class="kai-card" style="padding:8px 16px">
      <table class="table">
        <thead><tr><th>Name</th><th>Category</th><th>Price</th><th>Active</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let p of products()">
            <td>{{ p.name }}</td>
            <td>{{ catName(p.categoryId) }}</td>
            <td>{{ money(p.price) }}</td>
            <td><span class="badge" [class.off]="!p.isActive">{{ p.isActive ? 'Yes' : 'No' }}</span></td>
            <td class="row">
              <button class="btn btn-ghost" (click)="open(p)">Edit</button>
              <button class="btn btn-ghost" (click)="remove(p)">Delete</button>
            </td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="products().length === 0">No products yet.</p>
    </div>

    <div class="overlay" *ngIf="openModal()" (click)="close()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <h3>{{ form.id ? 'Edit product' : 'New product' }}</h3>
        <label>Name</label>
        <input class="input" [(ngModel)]="form.name" />
        <label>Category</label>
        <select class="select" [(ngModel)]="form.categoryId">
          <option [ngValue]="null">— None —</option>
          <option *ngFor="let c of categories()" [ngValue]="c.id">{{ c.name }}</option>
        </select>
        <label>Price (K)</label>
        <input class="input" type="number" [(ngModel)]="form.price" />
        <label>Image URL</label>
        <input class="input" [(ngModel)]="form.imageUrl" />
        <label class="row"><input type="checkbox" [(ngModel)]="form.isActive" /> Active</label>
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
    .badge.off { background: #fee2e2; color: #b91c1c; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 420px; padding: 20px; }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
  `],
})
export class ProductsComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  products = signal<Product[]>([]);
  categories = signal<Category[]>([]);
  openModal = signal(false);
  error = signal<string | null>(null);
  money = formatKina;

  form: Partial<Product> & { id?: string } = {};

  ngOnInit(): void {
    this.load();
    this.api.get<Category[]>('/api/categories').subscribe((c) => this.categories.set(c));
  }
  load(): void { this.api.get<Product[]>('/api/products').subscribe((p) => this.products.set(p)); }

  catName(id: string | null): string {
    return this.categories().find((c) => c.id === id)?.name ?? '—';
  }

  open(p?: Product): void {
    this.form = p ? { ...p } : { name: '', price: 0, categoryId: null, isActive: true, imageUrl: '' };
    this.openModal.set(true);
    this.error.set(null);
  }
  close(): void { this.openModal.set(false); }

  save(): void {
    const body = {
      name: this.form.name, price: Number(this.form.price), categoryId: this.form.categoryId,
      imageUrl: this.form.imageUrl || null, isActive: this.form.isActive,
    };
    const req = this.form.id
      ? this.api.put(`/api/products/${this.form.id}`, body)
      : this.api.post('/api/products', body);
    req.subscribe({
      next: () => { this.close(); this.load(); },
      error: (e) => this.error.set(e.error?.error ?? 'Failed'),
    });
  }

  async remove(p: Product): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete product', message: `Delete ${p.name}?`, danger: true }))) return;
    this.api.delete(`/api/products/${p.id}`).subscribe({ next: () => this.load() });
  }
}