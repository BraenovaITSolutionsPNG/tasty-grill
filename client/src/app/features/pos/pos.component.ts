import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Category, Product, DiningTable, CartItem, Order, PaymentMethod } from '../../core/models';
import { formatKina, paymentMethodLabel, PAYMENT_METHODS } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'tasty-pos',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="pos">
      <div class="pos-main">
        <div class="pos-top">
          <div class="tabs">
            <button class="tab" [class.active]="activeCategory() === null" (click)="setCategory(null)">All</button>
            <button class="tab" *ngFor="let c of categories()" [class.active]="activeCategory() === c.id"
                    (click)="setCategory(c.id)">{{ c.name }}</button>
          </div>
          <div class="order-type">
            <button class="btn" [class.btn-primary]="orderType() === 'dine_in'" (click)="setType('dine_in')">Dine-in</button>
            <button class="btn" [class.btn-primary]="orderType() === 'takeaway'" (click)="setType('takeaway')">Takeaway</button>
          </div>
        </div>

        <select class="select table-select" *ngIf="orderType() === 'dine_in'"
                [ngModel]="selectedTable()" (ngModelChange)="selectedTable.set($event)">
          <option [value]="null">Select a table…</option>
          <option *ngFor="let t of tables()" [value]="t.id">{{ t.label }} ({{ t.status }})</option>
        </select>

        <div class="grid-products">
          <button class="product kai-card" *ngFor="let p of filteredProducts()"
                  [class.inactive]="!p.isActive" (click)="addToCart(p)">
            <div class="product-img" *ngIf="p.imageUrl; else noimg" [style.background-image]="'url(' + p.imageUrl + ')'"></div>
            <ng-template #noimg><div class="product-img placeholder"><kai-icon name="dining"></kai-icon></div></ng-template>
            <div class="product-name">{{ p.name }}</div>
            <div class="product-price">{{ money(p.price) }}</div>
          </button>
        </div>
      </div>

      <div class="cart kai-card">
        <h3>Current Order</h3>
        <div class="cart-items">
          <div class="cart-row" *ngFor="let it of cart(); let i = index">
            <div class="cart-info">
              <div class="cart-name">{{ it.name }}</div>
              <div class="muted">{{ money(it.price) }} each</div>
            </div>
            <div class="qty">
              <button class="btn btn-ghost" (click)="dec(i)">−</button>
              <span>{{ it.quantity }}</span>
              <button class="btn btn-ghost" (click)="inc(i)">+</button>
            </div>
            <div class="cart-total">{{ money(it.price * it.quantity) }}</div>
            <button class="btn btn-ghost" (click)="remove(i)"><kai-icon name="close"></kai-icon></button>
          </div>
          <p class="muted empty" *ngIf="cart().length === 0">Tap products to add them.</p>
        </div>

        <div class="cart-summary">
          <div class="row spread"><span>Subtotal</span><span>{{ money(subtotal()) }}</span></div>
          <div class="row spread"><span>Tax ({{ taxRate() }}%)</span><span>{{ money(tax()) }}</span></div>
          <div class="row spread total"><strong>Total</strong><strong>{{ money(total()) }}</strong></div>
        </div>

        <label>Payment method</label>
        <select class="select" [(ngModel)]="method">
          <option *ngFor="let m of methods" [value]="m">{{ label(m) }}</option>
        </select>
        <input class="input" *ngIf="method() === 'other'" placeholder="Reference (optional)" [(ngModel)]="reference" />

        <p class="error" *ngIf="error()">{{ error() }}</p>
        <button class="btn btn-primary full" [disabled]="cart().length === 0 || loading()" (click)="pay()">
          {{ loading() ? 'Processing…' : 'Charge ' + money(total()) }}
        </button>
      </div>
    </div>

    <div class="receipt-overlay" *ngIf="receipt() as r" (click)="closeReceipt()">
      <div class="receipt kai-card" (click)="$event.stopPropagation()">
        <div class="receipt-brand">{{ restaurantName() }}</div>
        <div class="muted">Order #{{ r.orderNumber }}</div>
        <div class="muted">{{ dateTime(r.createdAt) }}</div>
        <hr />
        <div class="receipt-row" *ngFor="let it of r.items">
          <span>{{ it.quantity }}× {{ it.productName }}</span>
          <span>{{ money(it.quantity * it.unitPrice) }}</span>
        </div>
        <hr />
        <div class="row spread"><span>Subtotal</span><span>{{ money(r.subtotal) }}</span></div>
        <div class="row spread"><span>Tax</span><span>{{ money(r.tax) }}</span></div>
        <div class="row spread total"><strong>Total</strong><strong>{{ money(r.total) }}</strong></div>
        <div class="muted">Paid by {{ label(r.payments[0]?.method) }}</div>
        <hr />
        <div class="center muted">Thank you!</div>
        <button class="btn full" style="margin-top:12px" (click)="print()">Print</button>
      </div>
    </div>
  `,
  styles: [`
    .pos { display: grid; grid-template-columns: 1fr 360px; gap: 16px; height: calc(100vh - 120px); }
    @media (max-width: 900px) { .pos { grid-template-columns: 1fr; height: auto; } }
    .pos-main { display: flex; flex-direction: column; min-height: 0; }
    .pos-top { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
    .tabs { display: flex; gap: 8px; flex-wrap: wrap; flex: 1; }
    .tab { padding: 8px 14px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-weight: 500; }
    .tab.active { background: var(--primary); color: #fff; border-color: var(--primary); }
    .order-type { display: flex; gap: 6px; }
    .table-select { margin: 12px 0; max-width: 240px; }
    .grid-products { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 12px; overflow-y: auto; padding: 4px; flex: 1; align-content: start; }
    .product { padding: 0; text-align: left; display: flex; flex-direction: column; gap: 0; overflow: hidden; border: none; border-radius: 12px; background: var(--surface); box-shadow: inset 0 0 0 1px var(--border); }
    .product.inactive { opacity: .5; }
    .product-img { width: 100%; height: 110px; background-size: cover; background-repeat: no-repeat; background-position: center; display: grid; place-items: center; font-size: 24px; }
    .product-img.placeholder { background: var(--bg); }
    .product-name { font-weight: 600; font-size: 13px; line-height: 1.2; padding: 8px 10px 0; }
    .product-price { color: var(--primary); font-weight: 700; padding: 2px 10px 10px; }
    .cart { padding: 16px; display: flex; flex-direction: column; }
    .cart h3 { margin: 0 0 12px; }
    .cart-items { flex: 1; overflow-y: auto; min-height: 120px; }
    .cart-row { display: grid; grid-template-columns: 1fr auto auto auto; gap: 8px; align-items: center; padding: 8px 0; border-bottom: 1px solid var(--border); }
    .cart-name { font-weight: 500; }
    .qty { display: flex; align-items: center; gap: 6px; }
    .qty span { min-width: 20px; text-align: center; font-weight: 600; }
    .cart-total { font-weight: 600; min-width: 64px; text-align: right; }
    .empty { text-align: center; padding: 20px 0; }
    .cart-summary { border-top: 1px solid var(--border); padding: 12px 0; display: flex; flex-direction: column; gap: 6px; }
    .total { font-size: 16px; }
    .full { width: 100%; }
    .cart label { margin: 14px 0 8px; }
    .cart .select { margin-bottom: 14px; }
    .cart .btn-primary.full { margin-top: 4px; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .receipt-overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 50; padding: 20px; }
    .receipt { width: 320px; padding: 20px; font-size: 13px; }
    .receipt-brand { font-weight: 700; font-size: 16px; text-align: center; margin-bottom: 6px; }
    .receipt-row { display: flex; justify-content: space-between; padding: 2px 0; }
    hr { border: none; border-top: 1px dashed var(--border); margin: 8px 0; }
    .center { text-align: center; }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
  `],
})
export class PosComponent implements OnInit {
  private api = inject(ApiService);

  categories = signal<Category[]>([]);
  products = signal<Product[]>([]);
  tables = signal<DiningTable[]>([]);
  cart = signal<CartItem[]>([]);
  activeCategory = signal<string | null>(null);
  orderType = signal<'dine_in' | 'takeaway'>('dine_in');
  selectedTable = signal<string | null>(null);
  method = signal<PaymentMethod>('cash');
  reference = signal('');
  taxRate = signal(0);
  restaurantName = signal('Tasty Grill');
  loading = signal(false);
  error = signal<string | null>(null);
  receipt = signal<Order | null>(null);

  methods = PAYMENT_METHODS;
  money = formatKina;
  label = paymentMethodLabel;

  filteredProducts = computed(() => {
    const cat = this.activeCategory();
    return cat ? this.products().filter((p) => p.categoryId === cat) : this.products();
  });

  subtotal = computed(() => this.cart().reduce((s, i) => s + i.price * i.quantity, 0));
  tax = computed(() => Math.round(this.subtotal() * this.taxRate()) / 100);
  total = computed(() => this.subtotal() + this.tax());

  ngOnInit(): void {
    this.api.get<Category[]>('/api/categories').subscribe((c) => this.categories.set(c));
    this.api.get<Product[]>('/api/products').subscribe((p) => this.products.set(p));
    this.api.get<DiningTable[]>('/api/tables').subscribe((t) => this.tables.set(t));
    this.api.get<{ restaurant: { name: string; taxRate: number } }>('/api/restaurants/current').subscribe({
      next: (r) => {
        this.restaurantName.set(r.restaurant.name);
        this.taxRate.set(r.restaurant.taxRate ?? 0);
      },
    });
  }

  setCategory(id: string | null): void { this.activeCategory.set(id); }
  setType(t: 'dine_in' | 'takeaway'): void { this.orderType.set(t); }

  addToCart(p: Product): void {
    this.cart.update((items) => {
      const existing = items.find((i) => i.productId === p.id);
      if (existing) existing.quantity += 1;
      else items.push({ productId: p.id, name: p.name, price: p.price, quantity: 1 });
      return [...items];
    });
  }
  inc(i: number): void { this.cart.update((c) => c.map((it, idx) => idx === i ? { ...it, quantity: it.quantity + 1 } : it)); }
  dec(i: number): void {
    this.cart.update((c) => c.flatMap((it, idx) => idx === i ? (it.quantity > 1 ? [{ ...it, quantity: it.quantity - 1 }] : []) : [it]));
  }
  remove(i: number): void { this.cart.update((c) => c.filter((_, idx) => idx !== i)); }

  pay(): void {
    this.error.set(null);
    if (this.orderType() === 'dine_in' && !this.selectedTable()) {
      this.error.set('Select a table for dine-in orders.');
      return;
    }
    this.loading.set(true);
    const body = {
      items: this.cart().map((i) => ({ productId: i.productId, quantity: i.quantity, notes: i.notes })),
      method: this.method(),
      orderType: this.orderType(),
      tableId: this.orderType() === 'dine_in' ? this.selectedTable() : null,
    };
    this.api.post<Order>('/api/orders', body).subscribe({
      next: (order) => {
        this.receipt.set(order);
        this.cart.set([]);
        this.selectedTable.set(null);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err.error?.error ?? 'Failed to create order');
        this.loading.set(false);
      },
    });
  }

  closeReceipt(): void { this.receipt.set(null); }
  print(): void { window.print(); }

  dateTime(iso: string): string {
    return new Date(iso).toLocaleString('en-PG', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
}