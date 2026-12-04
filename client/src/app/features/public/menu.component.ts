import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Category, Product, Promotion, Restaurant, CartItem } from '../../core/models';
import { formatKina } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';

const CART_KEY = 'tasty-public-cart';

@Component({
  selector: 'kai-menu',
  standalone: true,
  imports: [NgIf, NgFor, RouterLink, IconComponent],
  template: `
    <div class="public" *ngIf="loaded(); else loading">
      <header class="menu-hero" [class.has-cover]="currentSlide().imageUrl" [style.background-image]="currentSlide().imageUrl ? ('url(' + currentSlide().imageUrl + ')') : null">
        <div class="hero-overlay">
          <h1>{{ currentSlide().title || (restaurant()?.name) || 'Menu' }}</h1>
          <p class="hero-sub" *ngIf="currentSlide().subtitle">{{ currentSlide().subtitle }}</p>
        </div>
        <ng-container *ngIf="slides().length > 1">
          <button class="slider-arrow left" (click)="prevSlide()" aria-label="Previous">‹</button>
          <button class="slider-arrow right" (click)="nextSlide()" aria-label="Next">›</button>
          <div class="dots">
            <button *ngFor="let s of slides(); let i = index" [class.active]="i === activeIndex()" (click)="go(i)" [attr.aria-label]="'Slide ' + (i+1)"></button>
          </div>
        </ng-container>
      </header>
      <div class="cart-bar" *ngIf="cart().length">
        <span class="grow">{{ cartCount() }} item(s) · {{ money(cartTotal()) }}</span>
        <a class="btn btn-primary" [routerLink]="['/order', restaurantId()]">View order</a>
      </div>
      <div class="cats" *ngIf="categories().length">
        <button class="tab" [class.active]="selected() === null" (click)="selected.set(null)">All</button>
        <button class="tab" *ngFor="let c of categories()" [class.active]="selected() === c.id" (click)="selected.set(c.id)">{{ c.name }}</button>
      </div>
      <div class="menu-grid">
        <div class="kai-card item" *ngFor="let p of filteredProducts()" (click)="add(p)">
          <div class="img" *ngIf="p.imageUrl; else ph" [style.background-image]="'url(' + p.imageUrl + ')'"></div>
          <ng-template #ph><div class="img placeholder"><kai-icon name="dining"></kai-icon></div></ng-template>
          <span class="qty-badge" *ngIf="qtyOf(p.id)">{{ qtyOf(p.id) }}</span>
          <div class="info">
            <strong class="p-name">{{ p.name }}</strong>
            <div class="row spread">
              <span class="price">{{ money(p.price) }}</span>
              <span class="add" [class.has]="qtyOf(p.id) > 0">{{ qtyOf(p.id) > 0 ? '✓' : '+' }}</span>
            </div>
          </div>
        </div>
      </div>
      <p class="muted empty" *ngIf="filteredProducts().length === 0">No products yet.</p>
    </div>
    <ng-template #loading><p style="padding:40px; text-align:center" class="muted">Loading menu…</p></ng-template>
  `,
  styles: [`
    .public { max-width: 960px; margin: 0 auto; padding: 0 20px 40px; min-height: 100vh; background: #0b0b0f; color: #e2e8f0; box-shadow: 0 0 0 100vmax #0b0b0f; position: relative; overflow: hidden; }
    .public::before, .public::after { content: ''; position: fixed; border-radius: 50%; filter: blur(80px); opacity: .45; z-index: 0; pointer-events: none; }
    .public::before { width: 420px; height: 420px; background: #b91c1c; top: -120px; left: -80px; animation: float1 12s ease-in-out infinite; }
    .public::after { width: 380px; height: 380px; background: #6366f1; bottom: -120px; right: -60px; animation: float2 14s ease-in-out infinite; }
    .public > * { position: relative; z-index: 1; }
    @keyframes float1 { 0%, 100% { transform: translate(0, 0); } 50% { transform: translate(40px, 30px); } }
    @keyframes float2 { 0%, 100% { transform: translate(0, 0); } 50% { transform: translate(-30px, -20px); } }
    .menu-hero { border-radius: 0; overflow: hidden; margin-bottom: 20px; position: relative; min-height: 240px; background: linear-gradient(160deg, #b91c1c 0%, #7f1d1d 100%); margin-left: calc(50% - 50vw); margin-right: calc(50% - 50vw); background-size: cover; background-position: center; }
    .slider-arrow { position: absolute; top: 50%; transform: translateY(-50%); width: 40px; height: 40px; border-radius: 50%; background: rgba(15,23,42,.5); color: #fff; border: none; font-size: 24px; line-height: 1; display: grid; place-items: center; cursor: pointer; }
    .slider-arrow.left { left: 12px; }
    .slider-arrow.right { right: 12px; }
    .dots { position: absolute; bottom: 14px; left: 50%; transform: translateX(-50%); display: flex; gap: 8px; }
    .dots button { width: 9px; height: 9px; border-radius: 50%; background: rgba(255,255,255,.5); border: none; cursor: pointer; padding: 0; transition: width .2s, background .2s; }
    .dots button.active { background: #fff; width: 20px; border-radius: 999px; }
    .menu-hero.has-cover { background-size: cover; background-position: center; }
    .hero-overlay { padding: 28px 24px; max-width: 960px; margin: 0 auto; background: linear-gradient(180deg, rgba(15,23,42,.15) 0%, rgba(15,23,42,.55) 100%); }
    .menu-hero h1 { margin: 0; color: #fff; font-size: 26px; font-weight: 800; letter-spacing: -.5px; }
    .hero-sub { margin: 6px 0 0; color: rgba(255,255,255,.85); font-weight: 500; }
    .hero-cta { margin-top: 14px; }
    .cats { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 18px; position: sticky; top: 8px; z-index: 5; padding: 6px 0; }
    .tab { padding: 8px 16px; border-radius: 999px; border: 1px solid rgba(255,255,255,.12); background: rgba(255,255,255,.06); font-weight: 600; color: #e2e8f0; cursor: pointer; backdrop-filter: blur(8px); }
    .tab:hover { border-color: rgba(255,255,255,.3); }
    .tab.active { background: var(--primary); color: #fff; border-color: var(--primary); box-shadow: 0 4px 12px rgba(185,28,28,.35); }
    .menu-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 14px; }
    .item { overflow: hidden; border: none; background: rgba(255,255,255,.05); backdrop-filter: blur(10px); box-shadow: inset 0 0 0 1px rgba(255,255,255,.08); color: #e2e8f0; width: 100%; cursor: pointer; position: relative; transition: transform .12s, box-shadow .12s; }
    .item:hover { transform: translateY(-2px); box-shadow: 0 10px 24px rgba(0,0,0,.4), inset 0 0 0 1px rgba(255,255,255,.15); }
    .cart-bar { position: sticky; top: 12px; margin-top: 16px; margin-bottom: 18px; display: flex; align-items: center; gap: 12px; background: rgba(20,20,28,.85); backdrop-filter: blur(12px); border: 1px solid rgba(255,255,255,.1); box-shadow: 0 10px 30px rgba(0,0,0,.4); color: #e2e8f0; padding: 12px 16px; border-radius: 14px; z-index: 6; animation: slideDown .25s ease; }
    @keyframes slideDown { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: none; } }
    .cart-bar .grow { flex: 1; font-weight: 600; }
    .img { width: 100%; height: 120px; background-size: cover; background-repeat: no-repeat; background-position: center; display: grid; place-items: center; font-size: 24px; }
    .img.placeholder { background: rgba(255,255,255,.05); }
    .info { padding: 12px; display: flex; flex-direction: column; gap: 8px; }
    .p-name { font-size: 14px; line-height: 1.3; color: #f1f5f9; }
    .price { color: #f87171; font-weight: 700; }
    .add { width: 26px; height: 26px; border-radius: 50%; background: var(--primary); color: #fff; font-weight: 700; display: grid; place-items: center; transition: background .2s, transform .15s; }
    .add.has { background: var(--success); }
    .qty-badge { position: absolute; top: 8px; right: 8px; background: var(--primary); color: #fff; border-radius: 999px; min-width: 22px; height: 22px; padding: 0 6px; display: grid; place-items: center; font-size: 12px; font-weight: 700; z-index: 2; box-shadow: 0 4px 10px rgba(0,0,0,.35); }
    .empty { text-align: center; padding: 24px 0; }
    .cta { margin-top: 24px; text-align: center; }
    .btn { text-decoration: none; }
    .public .muted { color: #94a3b8; }
    @media (max-width: 600px) {
      .public { padding: 0 12px 24px; }
      .hero-overlay { padding: 20px 16px; }
      .menu-hero h1 { font-size: 20px; }
      .cats { flex-wrap: nowrap; overflow-x: auto; -webkit-overflow-scrolling: touch; padding-bottom: 4px; }
      .tab { padding: 7px 13px; font-size: 13px; }
      .menu-grid { grid-template-columns: repeat(2, 1fr); gap: 10px; }
      .img { height: 100px; }
      .info { padding: 10px; gap: 6px; }
      .p-name { font-size: 13px; }
      .cart-bar { top: 8px; margin-bottom: 12px; padding: 10px 12px; }
    }
  `],
})
export class MenuComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  restaurantId = signal('');
  restaurant = signal<Restaurant | null>(null);
  categories = signal<Category[]>([]);
  products = signal<Product[]>([]);
  promotions = signal<Promotion[]>([]);
  selected = signal<string | null>(null);
  loaded = signal(false);
  cart = signal<CartItem[]>([]);
  money = formatKina;

  filteredProducts = computed(() => {
    const c = this.selected();
    return c ? this.products().filter((p) => p.categoryId === c) : this.products();
  });
  cartCount = computed(() => this.cart().reduce((s, i) => s + i.quantity, 0));
  cartTotal = computed(() => this.cart().reduce((s, i) => s + i.price * i.quantity, 0));

  slideIndex = signal(0);
  slides = computed(() => {
    const promos = this.promotions();
    if (promos.length) return promos.map((p) => ({ title: p.title, subtitle: p.subtitle, imageUrl: p.imageUrl }));
    const r = this.restaurant();
    return [{ title: r?.name || 'Menu', subtitle: r?.address || '', imageUrl: r?.coverImageUrl || null }];
  });
  activeIndex = computed(() => (this.slides().length ? this.slideIndex() % this.slides().length : 0));
  currentSlide = computed(() => this.slides()[this.activeIndex()] ?? null);
  private sliderTimer?: number;

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('restaurantId') ?? '';
    this.restaurantId.set(id);
    this.sliderTimer = window.setInterval(() => this.nextSlide(), 5000);
    try {
      const raw = JSON.parse(localStorage.getItem(CART_KEY) || 'null');
      if (raw && raw.restaurantId === id && Array.isArray(raw.items)) this.cart.set(raw.items);
    } catch { /* ignore */ }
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

  ngOnDestroy(): void { if (this.sliderTimer) window.clearInterval(this.sliderTimer); }

  nextSlide(): void { this.slideIndex.update((i) => (i + 1) % (this.slides().length || 1)); }
  prevSlide(): void { this.slideIndex.update((i) => (i - 1 + this.slides().length) % (this.slides().length || 1)); }
  go(i: number): void { this.slideIndex.set(i); }

  add(p: Product): void {
    this.cart.update((items) => {
      const ex = items.find((i) => i.productId === p.id);
      if (ex) ex.quantity += 1;
      else items.push({ productId: p.id, name: p.name, price: p.price, quantity: 1 });
      return [...items];
    });
    this.persist();
  }
  qtyOf(id: string): number { return this.cart().find((i) => i.productId === id)?.quantity ?? 0; }
  remove(i: number): void { this.cart.update((c) => c.filter((_, idx) => idx !== i)); this.persist(); }

  private persist(): void {
    localStorage.setItem(CART_KEY, JSON.stringify({ restaurantId: this.restaurantId(), items: this.cart() }));
  }
}