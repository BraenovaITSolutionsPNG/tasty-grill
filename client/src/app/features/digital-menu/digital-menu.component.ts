import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Category, Product, Promotion, DiningTable } from '../../core/models';
import { formatKina } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'kai-digital-menu',
  standalone: true,
  imports: [NgIf, NgFor, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Digital Menu</h1>
      <a class="btn btn-primary" [href]="menuUrl()" target="_blank">Open public menu <kai-icon name="external-link"></kai-icon></a>
    </div>
    <div class="kai-card" style="padding:16px">
      <div class="cats" *ngIf="categories().length">
        <button class="tab" [class.active]="selected() === null" (click)="selected.set(null)">All</button>
        <button class="tab" *ngFor="let c of categories()" [class.active]="selected() === c.id" (click)="selected.set(c.id)">{{ c.name }}</button>
      </div>
      <div class="menu-grid">
        <div class="kai-card menu-item" *ngFor="let p of filteredProducts()">
          <div class="menu-img" *ngIf="p.imageUrl; else ph" [style.background-image]="'url(' + p.imageUrl + ')'"></div>
          <ng-template #ph><div class="menu-img placeholder"><kai-icon name="dining"></kai-icon></div></ng-template>
          <div style="padding:10px">
            <div class="row spread"><strong>{{ p.name }}</strong><span>{{ money(p.price) }}</span></div>
            <div class="muted" *ngIf="p.ingredients">{{ p.ingredients }}</div>
          </div>
        </div>
      </div>
      <p class="muted" *ngIf="filteredProducts().length === 0">No products yet.</p>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .cats { display: flex; gap: 8px; flex-wrap: wrap; }
    .tab { padding: 8px 14px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-weight: 500; }
    .tab.active { background: var(--primary); color: #fff; border-color: var(--primary); }
    .menu-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 12px; margin-top: 16px; }
    .menu-item { overflow: hidden; border: none; box-shadow: inset 0 0 0 1px var(--border); }
    .menu-img { width: 100%; height: 100px; background-size: cover; background-repeat: no-repeat; background-position: center; display: grid; place-items: center; font-size: 24px; }
    .menu-img.placeholder { background: var(--bg); }
  `],
})
export class DigitalMenuComponent implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  categories = signal<Category[]>([]);
  products = signal<Product[]>([]);
  selected = signal<string | null>(null);
  restaurantId = signal<string | null>(null);
  money = formatKina;

  filteredProducts = computed(() => {
    const c = this.selected();
    return c ? this.products().filter((p) => p.categoryId === c) : this.products();
  });

  ngOnInit(): void {
    this.api.get<{ categories: Category[]; products: Product[] }>('/api/digital-menu').subscribe({
      next: (d) => { this.categories.set(d.categories); this.products.set(d.products.filter((p) => p.isActive)); },
    });
    this.restaurantId.set(this.auth.activeRestaurantId());
  }
  menuUrl(): string {
    const id = this.restaurantId();
    return id ? `/menu/${id}` : '#';
  }
}