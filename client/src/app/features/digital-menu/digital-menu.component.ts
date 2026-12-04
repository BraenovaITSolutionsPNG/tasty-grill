import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Category, Product, Restaurant } from '../../core/models';
import { formatKina } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'kai-digital-menu',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, RouterLink, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <div>
        <h1 style="margin:0">Digital Menu</h1>
        <span class="muted small" *ngIf="restaurant()?.accentColor || restaurant()?.coverImageUrl">
          <span *ngIf="restaurant()?.accentColor" class="swatch" [style.background]="restaurant()!.accentColor!"></span>
          Branding set
        </span>
      </div>
      <div class="row">
        <input class="input search" placeholder="Search products…" [(ngModel)]="search" />
        <select class="select" [(ngModel)]="sort" style="max-width:150px">
          <option value="name">Name</option>
          <option value="price-asc">Price ↑</option>
          <option value="price-desc">Price ↓</option>
          <option value="category">Category</option>
        </select>
        <button class="btn" (click)="toggleView()"><kai-icon name="products"></kai-icon> {{ view() === 'grid' ? 'List' : 'Grid' }}</button>
        <a class="btn btn-primary" [href]="menuUrl()" target="_blank">Open public menu <kai-icon name="external-link"></kai-icon></a>
      </div>
    </div>

    <div class="summary">
      <div class="kai-card sum"><div class="sum-label">Products</div><div class="sum-value">{{ filteredProducts().length }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Categories</div><div class="sum-value">{{ categories().length }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Active</div><div class="sum-value">{{ activeCount() }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Hidden</div><div class="sum-value">{{ hiddenCount() }}</div></div>
    </div>

    <p class="error" *ngIf="error()">{{ error() }}</p>

    <div class="kai-card" style="padding:16px">
      <div class="cats">
        <button class="tab" [class.active]="selected() === null" (click)="selected.set(null)">All</button>
        <button class="tab" *ngFor="let c of categories()" [class.active]="selected() === c.id" (click)="selected.set(c.id)">{{ c.name }}</button>
        <label class="row show-inactive"><input type="checkbox" [(ngModel)]="showInactive" /> Show hidden</label>
      </div>

      <div class="menu-grid" *ngIf="view() === 'grid'">
        <div class="kai-card menu-item" *ngFor="let p of filteredProducts()" [class.off]="!p.isActive">
          <div class="menu-img" *ngIf="p.imageUrl; else ph" [style.background-image]="'url(' + p.imageUrl + ')'"></div>
          <ng-template #ph><div class="menu-img placeholder"><kai-icon name="dining"></kai-icon></div></ng-template>
          <div style="padding:10px">
            <div class="row spread"><strong>{{ p.name }}</strong><span>{{ money(p.price) }}</span></div>
            <div class="muted small" *ngIf="p.ingredients">{{ p.ingredients }}</div>
            <div class="row spread" style="margin-top:6px">
              <span class="badge" [class.off]="p.available === false">{{ p.available === false ? 'Out of stock' : 'Available' }}</span>
              <a class="link small" [routerLink]="'/products'">Edit</a>
            </div>
          </div>
        </div>
      </div>

      <table class="table" *ngIf="view() === 'list'">
        <thead><tr><th>Name</th><th>Category</th><th class="amount">Price</th><th>Availability</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let p of filteredProducts()" [class.off]="!p.isActive">
            <td>{{ p.name }}</td><td>{{ catName(p.categoryId) }}</td><td class="amount">{{ money(p.price) }}</td>
            <td><span class="badge" [class.off]="p.available === false">{{ p.available === false ? 'Out' : 'In' }}</span></td>
            <td><a class="link small" [routerLink]="'/products'">Edit</a></td>
          </tr>
        </tbody>
      </table>

      <p class="muted" *ngIf="filteredProducts().length === 0">No products yet.</p>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .search { flex: 1; min-width: 150px; }
    .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; margin-bottom: 16px; }
    .sum { padding: 12px 14px; }
    .sum-label { color: var(--muted); font-size: 13px; }
    .sum-value { font-size: 22px; font-weight: 700; margin-top: 4px; }
    .cats { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
    .tab { padding: 8px 14px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-weight: 600; color: var(--text); cursor: pointer; }
    .tab.active { background: var(--primary); color: #fff; border-color: var(--primary); box-shadow: 0 4px 12px rgba(185,28,28,.25); }
    .show-inactive { margin-left: auto; font-weight: 500; display: inline-flex; align-items: center; gap: 6px; }
    .menu-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 12px; margin-top: 16px; }
    .menu-item { overflow: hidden; box-shadow: inset 0 0 0 1px var(--border); }
    .menu-item.off { opacity: .55; }
    .menu-img { width: 100%; height: 100px; background-size: cover; background-repeat: no-repeat; background-position: center; display: grid; place-items: center; font-size: 24px; }
    .menu-img.placeholder { background: var(--bg); color: var(--muted); }
    .badge { padding: 2px 8px; border-radius: 999px; background: #dcfce7; color: #15803d; font-size: 11px; font-weight: 600; }
    .badge.off { background: #fee2e2; color: #b91c1c; }
    .link { color: var(--primary); font-weight: 600; text-decoration: none; }
    .swatch { display: inline-block; width: 12px; height: 12px; border-radius: 3px; margin-right: 4px; vertical-align: middle; }
    .table .amount { text-align: right; }
    tr.off { opacity: .55; }
    .small { font-size: 12px; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
  `],
})
export class DigitalMenuComponent implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  categories = signal<Category[]>([]);
  products = signal<Product[]>([]);
  restaurant = signal<Restaurant | null>(null);
  selected = signal<string | null>(null);
  search = signal('');
  sort = 'name';
  view = signal<'grid' | 'list'>('grid');
  showInactive = false;
  error = signal<string | null>(null);
  restaurantId = signal<string | null>(null);
  money = formatKina;

  filteredProducts = computed(() => {
    const c = this.selected();
    const q = this.search().trim().toLowerCase();
    let list = this.products().filter((p) => (this.showInactive || p.isActive) && (!c || p.categoryId === c) && (!q || p.name.toLowerCase().includes(q)));
    const by = this.sort;
    list = [...list].sort((a, b) => {
      if (by === 'price-asc') return a.price - b.price;
      if (by === 'price-desc') return b.price - a.price;
      if (by === 'category') return (a.categoryId ?? '').localeCompare(b.categoryId ?? '');
      return a.name.localeCompare(b.name);
    });
    return list;
  });
  activeCount = computed(() => this.products().filter((p) => p.isActive).length);
  hiddenCount = computed(() => this.products().filter((p) => !p.isActive).length);

  ngOnInit(): void {
    this.api.get<Product[]>('/api/products').subscribe({ next: (p) => this.products.set(p), error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
    this.api.get<Category[]>('/api/categories').subscribe({ next: (c) => this.categories.set(c), error: () => undefined });
    this.api.get<{ restaurant: Restaurant }>('/api/restaurants/current').subscribe({ next: (d) => this.restaurant.set(d.restaurant), error: () => undefined });
    this.restaurantId.set(this.auth.activeRestaurantId());
  }

  catName(id: string | null): string { return this.categories().find((c) => c.id === id)?.name ?? '—'; }
  toggleView(): void { this.view.set(this.view() === 'grid' ? 'list' : 'grid'); }
  menuUrl(): string { const id = this.restaurantId(); return id ? `/menu/${id}` : '#'; }
}