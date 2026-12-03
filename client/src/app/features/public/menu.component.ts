import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Category, Product, Promotion, Restaurant } from '../../core/models';
import { formatKina } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'kai-menu',
  standalone: true,
  imports: [NgIf, NgFor, RouterLink, IconComponent],
  template: `
    <div class="public" *ngIf="loaded(); else loading">
      <header class="menu-hero">
        <h1>{{ restaurant()?.name || 'Menu' }}</h1>
        <div class="promos" *ngIf="promotions().length">
          <div class="promo" *ngFor="let p of promotions()">
            <div class="promo-img" *ngIf="p.imageUrl; else ph" [style.background-image]="'url(' + p.imageUrl + ')'"></div>
            <ng-template #ph><div class="promo-img placeholder"><kai-icon name="promotions"></kai-icon></div></ng-template>
            <div class="promo-cap"><strong>{{ p.title }}</strong><span class="muted">{{ p.subtitle }}</span></div>
          </div>
        </div>
      </header>
      <div class="cats" *ngIf="categories().length">
        <button class="tab" [class.active]="selected() === null" (click)="selected.set(null)">All</button>
        <button class="tab" *ngFor="let c of categories()" [class.active]="selected() === c.id" (click)="selected.set(c.id)">{{ c.name }}</button>
      </div>
      <div class="menu-grid">
        <div class="kai-card item" *ngFor="let p of filteredProducts()">
          <div class="img" *ngIf="p.imageUrl; else ph" [style.background-image]="'url(' + p.imageUrl + ')'"></div>
          <ng-template #ph><div class="img placeholder"><kai-icon name="dining"></kai-icon></div></ng-template>
          <div style="padding:10px">
            <div class="row spread"><strong>{{ p.name }}</strong><span class="price">{{ money(p.price) }}</span></div>
            <div class="muted" *ngIf="p.ingredients">{{ p.ingredients }}</div>
          </div>
        </div>
      </div>
      <p class="muted" *ngIf="filteredProducts().length === 0">No products yet.</p>
      <div class="cta">
        <a class="btn btn-primary" [routerLink]="['/order', restaurantId()]">Order online</a>
      </div>
    </div>
    <ng-template #loading><p style="padding:40px; text-align:center" class="muted">Loading menu…</p></ng-template>
  `,
  styles: [`
    .public { max-width: 900px; margin: 0 auto; padding: 20px; }
    .menu-hero h1 { margin: 0 0 16px; }
    .promos { display: flex; gap: 12px; overflow-x: auto; margin-bottom: 16px; }
    .promo { flex: 0 0 auto; width: 220px; }
    .promo-img { height: 120px; border-radius: 12px; background-size: cover; background-position: center; display:grid; place-items:center; font-size:28px; }
    .promo-img.placeholder { background: var(--bg); }
    .promo-cap { padding: 8px 4px; display:flex; flex-direction:column; }
    .cats { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:16px; }
    .tab { padding: 8px 14px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-weight: 500; cursor: pointer; }
    .tab.active { background: var(--primary); color: #fff; border-color: var(--primary); }
    .menu-grid { display:grid; grid-template-columns: repeat(auto-fill, minmax(180px,1fr)); gap:12px; }
    .item { overflow: hidden; border: none; box-shadow: inset 0 0 0 1px var(--border); }
    .img { width: 100%; height:110px; background-size:cover; background-repeat:no-repeat; background-position:center; display:grid; place-items:center; font-size:24px; }
    .img.placeholder { background: var(--bg); }
    .price { color: var(--primary); font-weight:700; }
    .cta { margin-top: 24px; text-align:center; }
    .btn { text-decoration:none; }
  `],
})
export class MenuComponent implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  restaurantId = signal('');
  restaurant = signal<Restaurant | null>(null);
  categories = signal<Category[]>([]);
  products = signal<Product[]>([]);
  promotions = signal<Promotion[]>([]);
  selected = signal<string | null>(null);
  loaded = signal(false);
  money = formatKina;

  filteredProducts = computed(() => {
    const c = this.selected();
    return c ? this.products().filter((p) => p.categoryId === c) : this.products();
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('restaurantId') ?? '';
    this.restaurantId.set(id);
    this.api.get<{ restaurant: Restaurant; categories: Category[]; products: Product[]; promotions: Promotion[] }>(
      `/api/public/menu/${id}`,
    ).subscribe({
      next: (d) => {
        this.restaurant.set(d.restaurant);
        this.categories.set(d.categories);
        this.products.set(d.products.filter((p) => p.isActive));
        this.promotions.set(d.promotions);
        this.loaded.set(true);
      },
      error: () => this.loaded.set(true),
    });
  }
}