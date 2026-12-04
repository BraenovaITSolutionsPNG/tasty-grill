import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Category, Product, CartItem, DiningTable } from '../../core/models';
import { formatKina } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';
import { DialogService } from '../../shared/dialog.service';

const CART_KEY = 'tasty-public-cart';

@Component({
  selector: 'kai-order',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="public">
      <div class="row spread" style="margin-bottom:12px">
        <h1 style="margin:0">Order Online</h1>
        <button type="button" class="btn close-btn" (click)="closeForm()"><kai-icon name="close"></kai-icon> Close</button>
      </div>

      <div class="kai-card cart" *ngIf="!placed()">
        <div class="cart-head">
          <h3>Your order</h3>
          <span class="count">{{ cartCount() }}</span>
        </div>

        <div class="cart-items">
          <div class="cart-row" *ngFor="let it of cart(); let i = index">
            <div class="grow">
              <strong>{{ it.name }}</strong>
              <div class="muted small">{{ money(it.price) }} each</div>
            </div>
            <div class="qty">
              <button type="button" class="btn btn-ghost small" (click)="dec(i)">−</button>
              <span class="qnum">{{ it.quantity }}</span>
              <button type="button" class="btn btn-ghost small" (click)="inc(i)">+</button>
            </div>
            <div class="line-total">{{ money(it.price * it.quantity) }}</div>
            <button type="button" class="btn btn-ghost small" (click)="remove(i)"><kai-icon name="close"></kai-icon></button>
          </div>
          <p class="empty" *ngIf="cart().length === 0">Your cart is empty — add items from the menu.</p>
        </div>

        <div class="summary">
          <div class="row spread total"><strong>Total</strong><strong>{{ money(total()) }}</strong></div>
        </div>

        <div class="fields">
          <label>Order type</label>
          <div class="order-type">
            <button type="button" class="btn" [class.btn-primary]="orderType() === 'takeaway'" (click)="setType('takeaway')">Takeaway</button>
            <button type="button" class="btn" [class.btn-primary]="orderType() === 'dine_in'" (click)="setType('dine_in')">Dine-in</button>
            <button type="button" class="btn" [class.btn-primary]="orderType() === 'delivery'" (click)="setType('delivery')">Delivery</button>
          </div>
          <select *ngIf="orderType() === 'dine_in'" class="select" [(ngModel)]="selectedTable">
            <option [ngValue]="null">Select a table…</option>
            <option *ngFor="let t of tables()" [ngValue]="t.id">{{ t.label }}</option>
          </select>
          <label>Name</label><input class="input" placeholder="Your name" [(ngModel)]="customerName" />
          <label>Phone</label><input class="input" placeholder="Phone number" [(ngModel)]="customerPhone" />
          <label>Notes</label><input class="input" placeholder="Any instructions?" [(ngModel)]="notes" />
        </div>

        <p class="error" *ngIf="error()">{{ error() }}</p>
        <button class="btn btn-primary full place-btn" [disabled]="cart().length === 0 || loading()" (click)="submit()">
          {{ loading() ? 'Placing…' : 'Place order · ' + money(total()) }}
        </button>

      </div>

      <div class="kai-card confirm" *ngIf="placed() as p">
        <div class="confetti"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <div class="check"><kai-icon name="check"></kai-icon></div>
        <h3>Order received!</h3>
        <p>Your order <strong>#{{ p.orderNumber }}</strong> is being prepared.</p>
        <p class="muted">Total {{ money(p.total) }}</p>
        <button class="btn" (click)="reset()">Order more</button>
      </div>
    </div>
  `,
  styles: [`
    .public { max-width: 800px; margin: 0 auto; padding: 20px; min-height: 100vh; background: #0b0b0f; color: #e2e8f0; box-shadow: 0 0 0 100vmax #0b0b0f; position: relative; overflow: hidden; }
    .public::before, .public::after { content: ''; position: fixed; border-radius: 50%; filter: blur(80px); opacity: .45; z-index: 0; pointer-events: none; }
    .public::before { width: 420px; height: 420px; background: #b91c1c; top: -120px; left: -80px; animation: float1 12s ease-in-out infinite; }
    .public::after { width: 380px; height: 380px; background: #6366f1; bottom: -120px; right: -60px; animation: float2 14s ease-in-out infinite; }
    .public > * { position: relative; z-index: 1; }
    @keyframes float1 { 0%, 100% { transform: translate(0, 0); } 50% { transform: translate(40px, 30px); } }
    @keyframes float2 { 0%, 100% { transform: translate(0, 0); } 50% { transform: translate(-30px, -20px); } }
    .public .muted { color: #94a3b8; }
    .public h1 { color: #fff; }
    .public .tab { background: rgba(255,255,255,.06); border-color: rgba(255,255,255,.12); color: #e2e8f0; backdrop-filter: blur(8px); }
    .public .tab.active { background: var(--primary); color: #fff; border-color: var(--primary); }
    .public .cart { background: rgba(255,255,255,.05) !important; backdrop-filter: blur(10px); box-shadow: inset 0 0 0 1px rgba(255,255,255,.08); color: #e2e8f0; }
    .public .cart .input { background: rgba(255,255,255,.08); color: #e2e8f0; border-color: rgba(255,255,255,.15); }
    .public .cart .select { background: #ffffff; color: #0f172a; border-color: rgba(255,255,255,.15); }
    .public .cart .select option { color: #0f172a; background: #ffffff; }
    .public .cart .input::placeholder { color: #64748b; }
    .public .item { background: rgba(255,255,255,.05); backdrop-filter: blur(10px); box-shadow: inset 0 0 0 1px rgba(255,255,255,.08); color: #e2e8f0; }
    .public .price { color: #f87171; }
    .public .line-total, .public .cart-total { color: #f1f5f9; }
    .public .count { background: var(--primary); }
    .cats { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:16px; }
    .tab { padding:6px 12px; border-radius:999px; border:1px solid var(--border); background:var(--surface); font-weight:500; }
    .tab.active { background: var(--primary); color:#fff; border-color: var(--primary); }
    .menu-grid { display:grid; grid-template-columns: repeat(auto-fill, minmax(150px,1fr)); gap:10px; }
    .item { text-align:left; overflow:hidden; }
    .img { height:80px; background-size:cover; background-position:center; display:grid; place-items:center; font-size:20px; }
    .img.placeholder { background: var(--bg); }
    .price { color: var(--primary); font-weight:700; }
    .total { font-size:16px; }
    .full { width:100%; }
    label { display:block; margin:10px 0 6px; font-weight:500; }
    .small { padding:2px 8px; font-size:12px; }
    .confirm { text-align: center; padding: 20px; background: rgba(255,255,255,.06); backdrop-filter: blur(10px); border: 1px solid rgba(255,255,255,.12); border-radius: 14px; margin-top: 14px; color: #e2e8f0; }
    .confirm h3 { color: #fff; margin: 0 0 8px; }
    .confirm .muted { color: #94a3b8; }
    .confirm .btn { background: rgba(255,255,255,.08); color: #e2e8f0; border: 1px solid rgba(255,255,255,.18); }
    .confirm { position: relative; overflow: hidden; }
    .check { width: 58px; height: 58px; border-radius: 50%; background: var(--success); color: #fff; display: grid; place-items: center; margin: 0 auto 12px; animation: pop .45s cubic-bezier(.2,.9,.3,1.4); }
    .check svg { width: 30px; height: 30px; }
    @keyframes pop { 0% { transform: scale(0); } 70% { transform: scale(1.15); } 100% { transform: scale(1); } }
    .confetti { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
    .confetti i { position: absolute; top: -12px; width: 8px; height: 8px; border-radius: 2px; animation: fall 1.6s ease-in forwards; }
    .confetti i:nth-child(1) { left: 8%; background: #f43f5e; animation-delay: 0s; }
    .confetti i:nth-child(2) { left: 18%; background: #f59e0b; animation-delay: .1s; }
    .confetti i:nth-child(3) { left: 28%; background: #22c55e; animation-delay: .05s; }
    .confetti i:nth-child(4) { left: 38%; background: #0ea5e9; animation-delay: .2s; }
    .confetti i:nth-child(5) { left: 48%; background: #a855f7; animation-delay: .12s; }
    .confetti i:nth-child(6) { left: 58%; background: #ec4899; animation-delay: .02s; }
    .confetti i:nth-child(7) { left: 68%; background: #f43f5e; animation-delay: .18s; }
    .confetti i:nth-child(8) { left: 76%; background: #f59e0b; animation-delay: .08s; }
    .confetti i:nth-child(9) { left: 84%; background: #22c55e; animation-delay: .15s; }
    .confetti i:nth-child(10) { left: 90%; background: #0ea5e9; animation-delay: .03s; }
    .confetti i:nth-child(11) { left: 14%; background: #a855f7; animation-delay: .22s; }
    .confetti i:nth-child(12) { left: 72%; background: #ec4899; animation-delay: .25s; }
    @keyframes fall { to { transform: translateY(340px) rotate(540deg); opacity: 0; } }
    .cart { margin-top: 20px; padding: 18px; }
    .cart-head { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
    .cart-head .grow { flex: 1; }
    .cart-head h3 { margin: 0; font-size: 18px; }
    .count { background: var(--primary); color: #fff; border-radius: 999px; padding: 0 9px; font-size: 12px; font-weight: 700; }
    .cart-items { display: flex; flex-direction: column; }
    .cart-row { display: grid; grid-template-columns: 1fr auto auto auto; gap: 10px; align-items: center; padding: 10px 0; border-bottom: 1px solid var(--border); }
    .cart-row:last-child { border-bottom: none; }
    .cart-row .grow { min-width: 0; }
    .qty { display: inline-flex; align-items: center; gap: 6px; }
    .qnum { min-width: 24px; text-align: center; font-weight: 700; }
    .line-total { font-weight: 700; min-width: 70px; text-align: right; }
    .empty { color: var(--muted); text-align: center; padding: 18px 0; }
    .summary { border-top: 1px solid var(--border); margin-top: 12px; padding-top: 12px; }
    .total { font-size: 18px; }
    .fields { display: flex; flex-direction: column; }
    .order-type { display: flex; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
    .order-type .btn { flex: 1; }
    .close-btn { background: rgba(255,255,255,.08); color: #e2e8f0; border: 1px solid rgba(255,255,255,.18); }
    .close-btn:hover { background: rgba(255,255,255,.16); color: #fff; }
    .cart-head .btn { color: #e2e8f0; border: 1px solid rgba(255,255,255,.18); background: rgba(255,255,255,.08); }
    .place-btn { height: 50px; border-radius: 12px; font-weight: 600; margin-top: 6px; }
    @media (max-width: 600px) {
      .public { padding: 12px; }
      .cart { padding: 14px; }
      .cart-row { grid-template-columns: 1fr auto auto; }
      .cart-row .line-total { display: none; }
      .menu-grid { grid-template-columns: repeat(2, 1fr); gap: 10px; }
      .img { height: 90px; }
    }
  `],
})
export class OrderComponent implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private dialog = inject(DialogService);
  restaurantId = signal('');
  categories = signal<Category[]>([]);
  products = signal<Product[]>([]);
  activeCategory = signal<string | null>(null);
  orderType = signal<'takeaway' | 'dine_in' | 'delivery'>('takeaway');
  tables = signal<DiningTable[]>([]);
  selectedTable = signal<string | null>(null);
  cart = signal<CartItem[]>([]);
  customerName = '';
  customerPhone = '';
  notes = '';
  loading = signal(false);
  error = signal<string | null>(null);
  placed = signal<{ orderNumber: number; total: number } | null>(null);
  money = formatKina;

  filtered = computed(() => {
    const c = this.activeCategory();
    return c ? this.products().filter((p) => p.categoryId === c) : this.products();
  });
  total = computed(() => this.cart().reduce((s, i) => s + i.price * i.quantity, 0));

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('restaurantId') ?? '';
    this.restaurantId.set(id);
    try {
      const raw = JSON.parse(localStorage.getItem(CART_KEY) || 'null');
      if (raw && raw.restaurantId === id && Array.isArray(raw.items)) this.cart.set(raw.items);
    } catch { /* ignore */ }
    this.api.get<{ categories: Category[]; products: Product[]; tables: DiningTable[] }>(`/api/public/menu/${id}`).subscribe({
      next: (d) => { this.categories.set(d.categories); this.products.set(d.products.filter((p) => p.isActive)); this.tables.set(d.tables ?? []); },
    });
  }

  setType(t: 'takeaway' | 'dine_in' | 'delivery'): void { this.orderType.set(t); }

  closeForm(): void {
    this.cart.set([]);
    localStorage.removeItem(CART_KEY);
    this.router.navigate(['/menu', this.restaurantId()]);
  }

  add(p: Product): void {
    this.cart.update((items) => {
      const ex = items.find((i) => i.productId === p.id);
      if (ex) ex.quantity += 1;
      else items.push({ productId: p.id, name: p.name, price: p.price, quantity: 1 });
      return [...items];
    });
    this.persist();
  }
  remove(i: number): void { this.cart.update((c) => c.filter((_, idx) => idx !== i)); this.persist(); }
  inc(i: number): void { this.cart.update((c) => c.map((it, idx) => (idx === i ? { ...it, quantity: it.quantity + 1 } : it))); this.persist(); }
  dec(i: number): void { this.cart.update((c) => c.flatMap((it, idx) => (idx === i ? (it.quantity > 1 ? [{ ...it, quantity: it.quantity - 1 }] : []) : [it]))); this.persist(); }
  cartCount = computed(() => this.cart().reduce((s, i) => s + i.quantity, 0));

  private persist(): void {
    localStorage.setItem(CART_KEY, JSON.stringify({ restaurantId: this.restaurantId(), items: this.cart() }));
  }

  submit(): void {
    if (!this.customerName.trim()) { this.dialog.alert({ title: 'Name required', message: 'Please enter your name' }); return; }
    if (this.orderType() === 'dine_in' && !this.selectedTable()) { this.error.set('Select a table for dine-in orders.'); return; }
    this.loading.set(true);
    this.error.set(null);
    this.api.post<{ orderNumber: number; total: number }>('/api/public/orders', {
      restaurantId: this.restaurantId(),
      items: this.cart().map((i) => ({ productId: i.productId, quantity: i.quantity })),
      orderType: this.orderType(),
      tableId: this.orderType() === 'dine_in' ? this.selectedTable() : null,
      customerName: this.customerName,
      customerPhone: this.customerPhone,
      customerNotes: this.notes,
    }).subscribe({
      next: (o) => { this.placed.set({ orderNumber: o.orderNumber, total: o.total }); this.cart.set([]); localStorage.removeItem(CART_KEY); this.loading.set(false); },
      error: (err) => { this.error.set(err?.error?.error ?? 'Failed to place order'); this.loading.set(false); },
    });
  }
  reset(): void { this.placed.set(null); this.customerName = ''; this.customerPhone = ''; this.notes = ''; this.cart.set([]); localStorage.removeItem(CART_KEY); }
}