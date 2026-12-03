import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Category, Product, CartItem } from '../../core/models';
import { formatKina } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';
import { DialogService } from '../../shared/dialog.service';

@Component({
  selector: 'kai-order',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="public">
      <h1>Order Online</h1>
      <div class="cats">
        <button class="tab" [class.active]="activeCategory() === null" (click)="activeCategory.set(null)">All</button>
        <button class="tab" *ngFor="let c of categories()" [class.active]="activeCategory() === c.id" (click)="activeCategory.set(c.id)">{{ c.name }}</button>
      </div>
      <div class="menu-grid">
        <button class="kai-card item" *ngFor="let p of filtered()" (click)="add(p)">
          <div class="img" *ngIf="p.imageUrl; else ph" [style.background-image]="'url(' + p.imageUrl + ')'"></div>
          <ng-template #ph><div class="img placeholder"><kai-icon name="dining"></kai-icon></div></ng-template>
          <div style="padding:10px"><div class="row spread"><strong>{{ p.name }}</strong><span class="price">{{ money(p.price) }}</span></div></div>
        </button>
      </div>

      <div class="kai-card cart" style="padding:16px; margin-top:20px">
        <h3 style="margin-top:0">Your order</h3>
        <div class="row" *ngFor="let it of cart(); let i = index">
          <div class="spacer">{{ it.quantity }}× {{ it.name }}</div>
          <div>{{ money(it.price * it.quantity) }}</div>
          <button class="btn btn-ghost small" (click)="remove(i)"><kai-icon name="close"></kai-icon></button>
        </div>
        <div class="row spread total" style="margin-top:10px"><strong>Total</strong><strong>{{ money(total()) }}</strong></div>
        <label>Name</label><input class="input" [(ngModel)]="customerName" />
        <label>Phone</label><input class="input" [(ngModel)]="customerPhone" />
        <label>Notes</label><input class="input" [(ngModel)]="notes" />
        <button class="btn btn-primary full" style="margin-top:14px" [disabled]="cart().length === 0 || loading()" (click)="submit()">
          {{ loading() ? 'Placing…' : 'Place order' }}
        </button>
        <div class="confirm" *ngIf="placed()">
          <h3>Order received!</h3>
          <p>Your order <strong>#{{ placed()!.orderNumber }}</strong> is being prepared.</p>
          <p class="muted">Total {{ money(placed()!.total) }}</p>
          <button class="btn" (click)="reset()">Order more</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .public { max-width: 800px; margin: 0 auto; padding: 20px; }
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
    .confirm { text-align:center; padding:16px; background: var(--primary-soft); border-radius:12px; margin-top:12px; }
  `],
})
export class OrderComponent implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private dialog = inject(DialogService);
  restaurantId = signal('');
  categories = signal<Category[]>([]);
  products = signal<Product[]>([]);
  activeCategory = signal<string | null>(null);
  cart = signal<CartItem[]>([]);
  customerName = '';
  customerPhone = '';
  notes = '';
  loading = signal(false);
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
    this.api.get<{ categories: Category[]; products: Product[] }>(`/api/public/menu/${id}`).subscribe({
      next: (d) => { this.categories.set(d.categories); this.products.set(d.products.filter((p) => p.isActive)); },
    });
  }

  add(p: Product): void {
    this.cart.update((items) => {
      const ex = items.find((i) => i.productId === p.id);
      if (ex) ex.quantity += 1;
      else items.push({ productId: p.id, name: p.name, price: p.price, quantity: 1 });
      return [...items];
    });
  }
  remove(i: number): void { this.cart.update((c) => c.filter((_, idx) => idx !== i)); }

  submit(): void {
    if (!this.customerName.trim()) { this.dialog.alert({ title: 'Name required', message: 'Please enter your name' }); return; }
    this.loading.set(true);
    this.api.post<{ orderNumber: number; total: number }>('/api/public/orders', {
      restaurantId: this.restaurantId(),
      items: this.cart().map((i) => ({ productId: i.productId, quantity: i.quantity })),
      orderType: 'takeaway',
      customerName: this.customerName,
      customerPhone: this.customerPhone,
      customerNotes: this.notes,
    }).subscribe({
      next: (o) => { this.placed.set({ orderNumber: o.orderNumber, total: o.total }); this.cart.set([]); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }
  reset(): void { this.placed.set(null); this.customerName = ''; this.customerPhone = ''; this.notes = ''; }
}