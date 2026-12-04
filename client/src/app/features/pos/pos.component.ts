import { Component, ElementRef, OnDestroy, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Category, Product, DiningTable, CartItem, Order, PaymentMethod } from '../../core/models';
import { formatKina, paymentMethodLabel, PAYMENT_METHODS } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';

type OrderType = 'dine_in' | 'takeaway' | 'delivery';
type DiscountType = 'none' | 'percent' | 'amount';
interface Split { method: PaymentMethod; amount: number }
interface HeldOrder { id: string; label: string; savedAt: number; cart: CartItem[]; orderType: OrderType; tableId: string | null; customerName: string; customerPhone: string; orderNote: string; discountType: DiscountType; discountValue: number; method: PaymentMethod }

const HELD_KEY = 'tasty-held-orders';

@Component({
  selector: 'tasty-pos',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="pos">
      <div class="pos-main">
        <div class="toolbar">
          <input #searchEl class="input search" placeholder="Search or scan barcode…  (F2)" [(ngModel)]="search" (keydown.enter)="addFirstMatch()" />
          <div class="order-type">
            <button class="btn" [class.btn-primary]="orderType() === 'dine_in'" (click)="setType('dine_in')">Dine-in</button>
            <button class="btn" [class.btn-primary]="orderType() === 'takeaway'" (click)="setType('takeaway')">Takeaway</button>
            <button class="btn" [class.btn-primary]="orderType() === 'delivery'" (click)="setType('delivery')">Delivery</button>
          </div>
          <button class="btn btn-ghost view-toggle" (click)="toggleTableView()" [title]="tableView() === 'grid' ? 'List view' : 'Grid view'">
            <kai-icon name="tables"></kai-icon>
          </button>
        </div>

        <div class="tabs">
          <button class="tab" [class.active]="activeCategory() === null" (click)="setCategory(null)">All</button>
          <button class="tab" *ngFor="let c of categories()" [class.active]="activeCategory() === c.id" (click)="setCategory(c.id)">{{ c.name }}</button>
        </div>

        <ng-container *ngIf="orderType() === 'dine_in'">
          <select *ngIf="tableView() === 'select'" class="select table-select"
                   [ngModel]="selectedTable()" (ngModelChange)="selectedTable.set($event)">
            <option [value]="null">Select a table…</option>
            <option *ngFor="let t of tables()" [value]="t.id" [disabled]="t.status === 'occupied'">{{ t.label }} ({{ t.status }})</option>
          </select>
          <div class="table-grid" *ngIf="tableView() === 'grid'">
            <button class="table-btn" *ngFor="let t of tables()" [class.active]="selectedTable() === t.id"
                    [class.occupied]="t.status === 'occupied'" [disabled]="t.status === 'occupied'" (click)="selectedTable.set(t.id)">
              {{ t.label }}<span class="muted">{{ t.status }}</span>
            </button>
          </div>
        </ng-container>

        <div class="grid-products">
          <button class="product kai-card" *ngFor="let p of filteredProducts()"
                  [class.inactive]="!p.isActive" (click)="addToCart(p)">
            <div class="product-img" *ngIf="p.imageUrl; else noimg" [style.background-image]="'url(' + p.imageUrl + ')'"></div>
            <ng-template #noimg><div class="product-img placeholder"><kai-icon name="dining"></kai-icon></div></ng-template>
            <div class="product-name">{{ p.name }}<span class="no-kitchen" *ngIf="p.needsKitchen === false">Ready</span></div>
            <div class="product-price">{{ money(p.price) }}</div>
          </button>
          <p class="muted empty" *ngIf="filteredProducts().length === 0">No products found.</p>
        </div>
      </div>

      <div class="cart kai-card">
        <div class="row spread" style="margin-bottom:12px">
          <h3 style="margin:0">Current Order</h3>
          <div class="row">
            <button class="btn btn-ghost small" (click)="holdOrder()" [disabled]="cart().length === 0"><kai-icon name="bills"></kai-icon> Hold</button>
            <button class="btn btn-ghost small" (click)="openHeld()" [disabled]="held().length === 0">Held ({{ held().length }})</button>
            <button class="btn btn-ghost small" (click)="clearCart()" [disabled]="cart().length === 0">Clear</button>
          </div>
        </div>

        <div class="cart-items">
          <div class="cart-row" *ngFor="let it of cart(); let i = index">
            <div class="cart-info">
              <div class="cart-name">{{ it.name }}</div>
              <div class="muted">{{ money(it.price) }} each</div>
              <input class="input note-input" placeholder="Add note…" [(ngModel)]="it.notes" *ngIf="showNote(i)" />
              <button class="link small" *ngIf="!showNote(i)" (click)="toggleNote(i)">+ note</button>
            </div>
            <div class="qty">
              <button class="btn btn-ghost" (click)="dec(i)">−</button>
              <input class="qty-input" type="number" min="1" [ngModel]="it.quantity" (ngModelChange)="setQty(i, $event)" />
              <button class="btn btn-ghost" (click)="inc(i)">+</button>
            </div>
            <div class="cart-total">{{ money(it.price * it.quantity) }}</div>
            <button class="btn btn-ghost" (click)="remove(i)"><kai-icon name="close"></kai-icon></button>
          </div>
          <p class="muted empty" *ngIf="cart().length === 0">Tap products to add them.</p>
        </div>

        <div class="cart-summary">
          <div class="row spread total"><strong>Total</strong><strong>{{ money(total()) }}</strong></div>
        </div>
        <button class="btn btn-primary full" [disabled]="cart().length === 0" (click)="openCheckout()">
          <kai-icon name="cashup"></kai-icon> Pay now
        </button>
      </div>
    </div>

    <div class="checkout-overlay" *ngIf="checkout()" (click)="closeCheckout()">
      <div class="checkout kai-card" (click)="$event.stopPropagation()">
        <div class="row spread" style="margin-bottom:16px">
          <h3 style="margin:0">Current Order</h3>
          <button class="btn btn-ghost" (click)="closeCheckout()">Back</button>
        </div>

        <div class="co-grid">
          <div class="co-items">
            <div class="co-row" *ngFor="let it of cart(); let i = index">
              <div class="grow">
                <strong>{{ it.quantity }}× {{ it.name }}</strong>
                <div class="muted small">{{ money(it.price) }} each</div>
                <input class="input note-input" placeholder="Add note…" [(ngModel)]="it.notes" *ngIf="showNote(i)" />
                <button class="link small" *ngIf="!showNote(i)" (click)="toggleNote(i)">+ note</button>
              </div>
              <div class="qty">
                <button class="btn btn-ghost" (click)="dec(i)">−</button>
                <input class="qty-input" type="number" min="1" [ngModel]="it.quantity" (ngModelChange)="setQty(i, $event)" />
                <button class="btn btn-ghost" (click)="inc(i)">+</button>
              </div>
              <div class="cart-total">{{ money(it.price * it.quantity) }}</div>
              <button class="btn btn-ghost" (click)="remove(i)"><kai-icon name="close"></kai-icon></button>
            </div>
            <p class="muted empty" *ngIf="cart().length === 0">No items.</p>
          </div>

          <div class="co-pay">
            <div class="cart-summary">
              <div class="row spread"><span>Subtotal</span><span>{{ money(subtotal()) }}</span></div>
              <div class="row spread">
                <span>Discount</span>
                <span class="row">
                  <select class="select small-select" [ngModel]="discountType()" (ngModelChange)="discountType.set($event)">
                    <option value="none">None</option><option value="percent">%</option><option value="amount">K</option>
                  </select>
                  <input class="input small-input" *ngIf="discountType() !== 'none'" type="number" min="0"
                         [ngModel]="discountValue()" (ngModelChange)="discountValue.set(num($event))" />
                  <span *ngIf="discountType() !== 'none'">-{{ money(discountAmount()) }}</span>
                </span>
              </div>
              <div class="row spread"><span>Tax ({{ taxRate() }}%)</span><span>{{ money(tax()) }}</span></div>
              <div class="row spread total"><strong>Total</strong><strong>{{ money(total()) }}</strong></div>
            </div>

            <label>Customer</label>
            <div class="row">
              <input class="input" placeholder="Name (optional)" [(ngModel)]="customerName" />
              <input class="input" placeholder="Phone (optional)" [(ngModel)]="customerPhone" style="max-width:140px" />
            </div>
            <input class="input" placeholder="Order note (optional)" [(ngModel)]="orderNote" style="margin-top:8px" />

            <div class="row spread" style="margin-top:12px">
              <label style="margin:0">Payment method</label>
              <label class="row small"><input type="checkbox" [(ngModel)]="splitMode" /> Split</label>
            </div>

            <ng-container *ngIf="!splitMode()">
              <select class="select" [(ngModel)]="method">
                <option *ngFor="let m of methods" [value]="m">{{ label(m) }}</option>
              </select>
              <div class="row" *ngIf="method() === 'cash'" style="margin-top:8px">
                <input class="input" type="number" min="0" placeholder="Cash received" [ngModel]="cashReceived()" (ngModelChange)="cashReceived.set(num($event))" />
                <span class="change" [class.short]="isShort()">Change {{ money(changeDue()) }}</span>
              </div>
              <input class="input" *ngIf="method() === 'other'" placeholder="Reference (optional)" [(ngModel)]="reference" style="margin-top:8px" />
            </ng-container>

            <ng-container *ngIf="splitMode()">
              <div class="split-row" *ngFor="let sp of splits(); let i = index">
                <select class="select" [ngModel]="sp.method" (ngModelChange)="setSplitMethod(i, $event)">
                  <option *ngFor="let m of methods" [value]="m">{{ label(m) }}</option>
                </select>
                <input class="input" type="number" min="0" [ngModel]="sp.amount" (ngModelChange)="setSplitAmount(i, num($event))" />
                <button class="btn btn-ghost" (click)="removeSplit(i)"><kai-icon name="close"></kai-icon></button>
              </div>
              <div class="row spread small" style="margin:6px 0">
                <button class="link" (click)="addSplit()">+ Add payment</button>
                <span [class.err]="splitSum() !== total()">Split {{ money(splitSum()) }} / {{ money(total()) }}</span>
              </div>
            </ng-container>

            <div class="co-error">
              <p class="error" *ngIf="error()">{{ error() }}</p>
            </div>
            <div class="row co-actions">
              <button class="btn btn-primary" [disabled]="cart().length === 0 || loading() || !canPay()" (click)="pay()">
                {{ loading() ? 'Processing…' : 'Charge ' + money(total()) }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="receipt-overlay" *ngIf="receipt() as r" (click)="closeReceipt()">
      <div class="receipt kai-card" (click)="$event.stopPropagation()">
        <img class="receipt-logo" [src]="restaurantLogo()" alt="Logo" />
        <div class="receipt-brand">{{ restaurantName() }}</div>
        <div class="receipt-meta">Order #{{ r.orderNumber }} · {{ r.orderType === 'dine_in' ? 'Dine-in' : r.orderType === 'delivery' ? 'Delivery' : 'Takeaway' }}</div>
        <div class="receipt-meta">{{ dateTime(r.createdAt) }}</div>
        <hr />
        <div class="receipt-row" *ngFor="let it of r.items">
          <span class="it-name">{{ it.quantity }}× {{ it.productName }}</span>
          <span class="it-amt">{{ money(it.quantity * it.unitPrice) }}</span>
        </div>
        <hr />
        <div class="receipt-line"><span>Subtotal</span><span>{{ money(r.subtotal) }}</span></div>
        <div class="receipt-line" *ngIf="r.discountAmount"><span>Discount</span><span>-{{ money(r.discountAmount) }}</span></div>
        <div class="receipt-line"><span>Tax</span><span>{{ money(r.tax) }}</span></div>
        <div class="receipt-line grand"><strong>Total</strong><strong>{{ money(r.total) }}</strong></div>
        <div class="receipt-meta" *ngIf="r.payments.length">Paid by {{ label(r.payments[0].method) }}{{ r.payments.length > 1 ? ' +' + (r.payments.length - 1) : '' }}</div>
        <hr />
        <div class="receipt-thanks">Thank you!</div>
        <button class="btn full no-print" style="margin-top:12px" (click)="print()">Print</button>
      </div>
    </div>

    <div class="receipt-overlay" *ngIf="showHeld()" (click)="showHeld.set(false)">
      <div class="receipt kai-card held" (click)="$event.stopPropagation()">
        <div class="row spread"><h3 style="margin:0">Held Orders</h3><button class="btn btn-ghost small" (click)="showHeld.set(false)"><kai-icon name="close"></kai-icon></button></div>
        <div class="held-row" *ngFor="let h of held()">
          <div class="grow">
            <strong>{{ h.label }}</strong>
            <div class="muted">{{ h.cart.length }} items · {{ time(h.savedAt) }}</div>
          </div>
          <button class="btn small" (click)="resumeHeld(h)">Resume</button>
          <button class="btn btn-ghost small" (click)="deleteHeld(h)"><kai-icon name="close"></kai-icon></button>
        </div>
        <p class="muted" *ngIf="held().length === 0">No held orders.</p>
      </div>
    </div>
  `,
  styles: [`
    .pos { display: grid; grid-template-columns: 1fr 380px; gap: 16px; height: calc(100vh - 120px); min-height: 480px; }
    @media (max-width: 900px) { .pos { grid-template-columns: 1fr; height: auto; min-height: 0; } }
    .pos-main { display: flex; flex-direction: column; min-height: 0; gap: 12px; }
    .toolbar { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; background: var(--surface); border: 1px solid var(--border); padding: 10px 12px; border-radius: 14px; }
    .search { flex: 1; min-width: 180px; }
    .order-type { display: inline-flex; gap: 2px; background: var(--bg); border: 1px solid var(--border); border-radius: 999px; padding: 3px; }
    .order-type .btn { border: none; background: transparent; padding: 6px 12px; border-radius: 999px; font-weight: 600; color: var(--muted); }
    .order-type .btn:hover { color: var(--text); }
    .order-type .btn.btn-primary { background: var(--primary); color: #fff; box-shadow: 0 2px 8px rgba(185,28,28,.25); }
    .view-toggle { flex: 0 0 auto; }
    .tabs { display: flex; gap: 8px; flex-wrap: wrap; }
    .tab { padding: 8px 16px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-weight: 600; color: var(--text); cursor: pointer; white-space: nowrap; transition: background .15s, color .15s, border-color .15s, box-shadow .15s; }
    .tab:hover { border-color: var(--primary); color: var(--primary); }
    .tab.active { background: var(--primary); color: #fff; border-color: var(--primary); box-shadow: 0 4px 12px rgba(185,28,28,.25); }
    .table-select { margin: 12px 0; max-width: 240px; }
    .table-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(90px, 1fr)); gap: 8px; margin-bottom: 12px; }
    .table-btn { border: 1px solid var(--border); border-radius: 10px; background: var(--surface); padding: 8px; font-weight: 600; display: flex; flex-direction: column; gap: 2px; }
    .table-btn.active { background: var(--primary); color: #fff; border-color: var(--primary); }
    .table-btn.occupied { opacity: .4; }
    .table-btn .muted { font-size: 11px; }
    .grid-products { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 12px; overflow-y: auto; padding: 4px; flex: 1; align-content: start; }
    .product { padding: 0; text-align: left; display: flex; flex-direction: column; gap: 0; overflow: hidden; border: none; border-radius: 12px; background: var(--surface); box-shadow: inset 0 0 0 1px var(--border); transition: transform .12s ease, box-shadow .12s ease; }
    .product:hover { transform: translateY(-2px); box-shadow: 0 10px 22px rgba(15,23,42,.12), inset 0 0 0 1px var(--border); }
    .product:active { transform: translateY(0); }
    .product.inactive { opacity: .5; }
    .product-img { width: 100%; height: 110px; background-size: cover; background-repeat: no-repeat; background-position: center; display: grid; place-items: center; font-size: 24px; }
    .product-img.placeholder { background: var(--bg); }
    .product-name { font-weight: 600; font-size: 13px; line-height: 1.2; padding: 8px 10px 0; }
    .product-name .no-kitchen { margin-left: 6px; font-size: 10px; font-weight: 700; color: var(--success); background: #dcfce7; padding: 0 6px; border-radius: 999px; vertical-align: middle; }
    .product-price { color: var(--primary); font-weight: 700; padding: 2px 10px 10px; }
    .cart { padding: 16px; display: flex; flex-direction: column; min-height: 0; }
    .cart h3 { font-size: 16px; }
    .cart-items { flex: 1; overflow-y: auto; min-height: 120px; }
    .cart-row { display: grid; grid-template-columns: 1fr auto auto auto; gap: 8px; align-items: center; padding: 8px 0; border-bottom: 1px solid var(--border); }
    .cart-name { font-weight: 500; }
    .qty { display: flex; align-items: center; gap: 6px; }
    .qty-input { width: 48px; text-align: center; border: 1px solid var(--border); border-radius: 8px; padding: 4px; }
    .note-input { margin-top: 6px; }
    .link.small, .small { font-size: 12px; }
    .cart-total { font-weight: 600; min-width: 64px; text-align: right; }
    .empty { text-align: center; padding: 20px 0; }
    .cart-summary { border-top: 1px solid var(--border); padding: 12px 0; display: flex; flex-direction: column; gap: 6px; }
    .total { font-size: 16px; }
    .full { width: 100%; }
    .small-select { padding: 4px 8px; font-size: 13px; }
    .small-input { width: 70px; padding: 4px 8px; font-size: 13px; }
    .cart label { margin: 14px 0 8px; }
    .cart .select { margin-bottom: 14px; }
    .cart .btn-primary.full { margin-top: 4px; }
    .change { font-size: 13px; font-weight: 600; }
    .change.short { color: var(--danger); }
    .split-row { display: grid; grid-template-columns: 1fr 90px auto; gap: 8px; margin-bottom: 8px; align-items: center; }
    .err { color: var(--danger); }
    .error { color: var(--danger); font-size: 13px; height: 18px; min-height: 18px; line-height: 18px; margin: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
    .receipt-overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 50; padding: 20px; }
    .receipt { width: 340px; padding: 20px; font-size: 13px; font-family: 'Courier New', ui-monospace, monospace; }
    .receipt.held { width: 420px; max-height: 80vh; overflow-y: auto; }
    .receipt-logo { width: 72px; height: 72px; object-fit: contain; display: block; margin: 0 auto 10px; filter: grayscale(1) contrast(1.15); }
    .receipt-brand { font-weight: 700; font-size: 16px; text-align: center; margin-bottom: 4px; }
    .receipt-meta { text-align: center; color: var(--muted); font-size: 12px; }
    .receipt-row { display: flex; justify-content: space-between; padding: 2px 0; }
    .receipt-row .it-name { flex: 1; padding-right: 8px; }
    .receipt-line { display: flex; justify-content: space-between; padding: 2px 0; }
    .receipt-line.grand { font-size: 15px; margin-top: 4px; }
    .receipt-thanks { text-align: center; color: var(--muted); margin-top: 4px; }
    .held-row { display: flex; align-items: center; gap: 8px; padding: 10px 0; border-bottom: 1px solid var(--border); }
    .held-row:last-child { border-bottom: none; }
    hr { border: none; border-top: 1px dashed var(--border); margin: 8px 0; }
    .center { text-align: center; }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
    .small.row label, label.small { display: inline-flex; align-items: center; gap: 6px; margin: 0; font-weight: 500; }
    .checkout-overlay { position: fixed; inset: 0; z-index: 45; background: rgba(15,23,42,.5); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); display: grid; place-items: center; padding: 20px; animation: dlg-fade .15s ease; }
    .checkout { width: 920px; max-width: 100%; max-height: 92vh; overflow-y: auto; padding: 24px; }
    .co-grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 24px; }
    @media (max-width: 780px) { .co-grid { grid-template-columns: 1fr; } }
    .co-items { display: flex; flex-direction: column; }
    .co-row { display: grid; grid-template-columns: 1fr auto auto auto; gap: 10px; align-items: center; padding: 10px 0; border-bottom: 1px solid var(--border); }
    .co-row:last-child { border-bottom: none; }
    .co-pay .cart-summary { padding-top: 0; border-top: none; }
    .co-error { min-height: 20px; margin-top: 8px; }
    .co-error .error { margin: 0; }
    .co-actions { display: flex; gap: 10px; margin-top: 12px; }
    .co-actions .btn { flex: 1; justify-content: center; display: inline-flex; align-items: center; gap: 6px; }
    @keyframes dlg-fade { from { opacity: 0; } to { opacity: 1; } }
    @media print {
      .pos { display: none !important; }
      .receipt-overlay { position: static; background: none; padding: 0; display: block; }
      .receipt { width: 80mm; max-width: 80mm; margin: 0 auto; box-shadow: none; border: none; padding: 4mm; font-size: 12px; }
      .receipt .btn, .receipt .no-print { display: none !important; }
    }
  `],
})
export class PosComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);

  categories = signal<Category[]>([]);
  products = signal<Product[]>([]);
  tables = signal<DiningTable[]>([]);
  cart = signal<CartItem[]>([]);
  activeCategory = signal<string | null>(null);
  orderType = signal<OrderType>('dine_in');
  selectedTable = signal<string | null>(null);
  method = signal<PaymentMethod>('cash');
  reference = signal('');
  taxRate = signal(0);
  restaurantName = signal('Tasty Grill');
  restaurantLogo = signal('/assets/logo.png');
  loading = signal(false);
  error = signal<string | null>(null);
  receipt = signal<Order | null>(null);
  checkout = signal(false);

  search = signal('');
  tableView = signal<'select' | 'grid'>('select');
  customerName = signal('');
  customerPhone = signal('');
  orderNote = signal('');
  discountType = signal<DiscountType>('none');
  discountValue = signal(0);
  cashReceived = signal<number | null>(null);
  splitMode = signal(false);
  splits = signal<Split[]>([]);
  held = signal<HeldOrder[]>([]);
  showHeld = signal(false);
  notesOpen = signal<Record<number, boolean>>({});

  private searchEl = viewChild<ElementRef<HTMLInputElement>>('searchEl');

  methods = PAYMENT_METHODS;
  money = formatKina;
  label = paymentMethodLabel;

  filteredProducts = computed(() => {
    const cat = this.activeCategory();
    const q = this.search().trim().toLowerCase();
    return this.products().filter((p) => {
      if (cat && p.categoryId !== cat) return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
  });

  subtotal = computed(() => this.cart().reduce((s, i) => s + i.price * i.quantity, 0));
  discountAmount = computed(() => {
    const t = this.discountType();
    const v = this.discountValue();
    if (t === 'percent') return Math.round(this.subtotal() * v) / 100;
    if (t === 'amount') return Math.min(v, this.subtotal());
    return 0;
  });
  discountedSubtotal = computed(() => this.subtotal() - this.discountAmount());
  tax = computed(() => Math.round(this.discountedSubtotal() * this.taxRate()) / 100);
  total = computed(() => this.discountedSubtotal() + this.tax());
  changeDue = computed(() => (this.cashReceived() ?? 0) - this.total());
  isShort = computed(() => this.method() === 'cash' && this.cashReceived() !== null && (this.cashReceived() ?? 0) < this.total());
  splitSum = computed(() => this.splits().reduce((s, x) => s + (Number(x.amount) || 0), 0));

  canPay = computed(() => {
    if (this.cart().length === 0) return false;
    if (this.orderType() === 'dine_in' && !this.selectedTable()) return false;
    if (this.splitMode()) return this.splits().length > 0 && this.splitSum() === this.total() && this.total() > 0;
    return true;
  });

  ngOnInit(): void {
    this.api.get<Category[]>('/api/categories').subscribe((c) => this.categories.set(c));
    this.api.get<Product[]>('/api/products').subscribe((p) => this.products.set(p));
    this.api.get<DiningTable[]>('/api/tables').subscribe((t) => this.tables.set(t));
    this.api.get<{ restaurant: { name: string; taxRate: number; logoUrl?: string | null } }>('/api/restaurants/current').subscribe({
      next: (r) => { this.restaurantName.set(r.restaurant.name); this.restaurantLogo.set(r.restaurant.logoUrl || '/assets/logo.png'); this.taxRate.set(r.restaurant.taxRate ?? 0); },
    });
    setTimeout(() => this.searchEl()?.nativeElement.focus(), 300);
  }

  ngOnDestroy(): void { window.removeEventListener('keydown', this.onKey); }

  private onKey = (e: KeyboardEvent) => {
    if (e.key === 'F2') { e.preventDefault(); this.searchEl()?.nativeElement.focus(); }
    if (e.key === 'Escape') { this.receipt.set(null); this.showHeld.set(false); }
  };

  constructor() { window.addEventListener('keydown', this.onKey); }

  num(v: unknown): number { const n = Number(v); return Number.isFinite(n) ? n : 0; }
  time(ts: number): string { return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }

  setCategory(id: string | null): void { this.activeCategory.set(id); }
  setType(t: OrderType): void { this.orderType.set(t); }
  toggleTableView(): void { this.tableView.set(this.tableView() === 'grid' ? 'select' : 'grid'); }

  addFirstMatch(): void {
    const list = this.filteredProducts();
    if (list.length > 0) { this.addToCart(list[0]); this.search.set(''); }
  }

  addToCart(p: Product): void {
    if (!p.isActive) return;
    this.cart.update((items) => {
      const existing = items.find((i) => i.productId === p.id);
      if (existing) existing.quantity += 1;
      else items.push({ productId: p.id, name: p.name, price: p.price, quantity: 1, notes: '' });
      return [...items];
    });
  }
  inc(i: number): void { this.cart.update((c) => c.map((it, idx) => idx === i ? { ...it, quantity: it.quantity + 1 } : it)); }
  dec(i: number): void { this.cart.update((c) => c.flatMap((it, idx) => idx === i ? (it.quantity > 1 ? [{ ...it, quantity: it.quantity - 1 }] : []) : [it])); }
  setQty(i: number, v: unknown): void { const q = Math.max(1, Math.floor(this.num(v))); this.cart.update((c) => c.map((it, idx) => idx === i ? { ...it, quantity: q } : it)); }
  remove(i: number): void { this.cart.update((c) => c.filter((_, idx) => idx !== i)); }
  clearCart(): void { this.cart.set([]); this.error.set(null); }
  toggleNote(i: number): void { this.notesOpen.update((m) => ({ ...m, [i]: !m[i] })); }
  showNote(i: number): boolean { return !!this.notesOpen()[i]; }

  addSplit(): void { this.splits.update((s) => [...s, { method: this.method(), amount: Math.max(0, this.total() - this.splitSum()) }]); }
  removeSplit(i: number): void { this.splits.update((s) => s.filter((_, idx) => idx !== i)); }
  setSplitMethod(i: number, m: PaymentMethod): void { this.splits.update((s) => s.map((x, idx) => idx === i ? { ...x, method: m } : x)); }
  setSplitAmount(i: number, a: number): void { this.splits.update((s) => s.map((x, idx) => idx === i ? { ...x, amount: a } : x)); }

  private buildBody(takePayment: boolean, methodOverride?: PaymentMethod) {
    return {
      items: this.cart().map((i) => ({ productId: i.productId, quantity: i.quantity, notes: i.notes || null })),
      method: methodOverride ?? this.method(),
      orderType: this.orderType(),
      tableId: this.orderType() === 'dine_in' ? this.selectedTable() : null,
      takePayment,
      customerName: this.customerName() || null,
      customerPhone: this.customerPhone() || null,
      customerNotes: this.orderNote() || null,
      discountType: this.discountType(),
      discountValue: this.discountValue(),
    };
  }

  private finish(order: Order): void {
    // Auto-send kitchen-prep items to the KDS; drinks/ready items stay off the kitchen.
    if ((order.items ?? []).some((i) => i.needsKitchen !== false)) {
      this.api.patch(`/api/orders/${order.id}/status`, { status: 'sent_to_kitchen' }).subscribe({ next: () => undefined, error: () => undefined });
    }
    this.receipt.set(order);
    this.checkout.set(false);
    this.cart.set([]);
    this.selectedTable.set(null);
    this.customerName.set(''); this.customerPhone.set(''); this.orderNote.set('');
    this.discountType.set('none'); this.discountValue.set(0); this.cashReceived.set(null);
    this.splitMode.set(false); this.splits.set([]); this.loading.set(false);
  }

  pay(): void {
    this.error.set(null);
    if (!this.canPay()) { this.error.set('Complete the order details first.'); return; }
    this.loading.set(true);
    if (!this.splitMode()) {
      this.api.post<Order>('/api/orders', this.buildBody(true)).subscribe({
        next: (o) => this.finish(o),
        error: (err) => { this.error.set(err.error?.error ?? 'Failed to create order'); this.loading.set(false); },
      });
      return;
    }
    // Split: create unpaid, then record each payment.
    this.api.post<Order>('/api/orders', this.buildBody(false)).subscribe({
      next: (order) => {
        const payments = this.splits();
        let i = 0;
        const next = (current: Order) => {
          if (i >= payments.length) { this.finish(current); return; }
          const p = payments[i++];
          this.api.post<Order>(`/api/orders/${order.id}/payments`, { method: p.method, amount: p.amount }).subscribe({
            next: (updated) => next(updated),
            error: (err) => { this.error.set(err.error?.error ?? 'Failed to record payment'); this.loading.set(false); },
          });
        };
        next(order);
      },
      error: (err) => { this.error.set(err.error?.error ?? 'Failed to create order'); this.loading.set(false); },
    });
  }

  private loadHeld(): void {
    try { this.held.set(JSON.parse(localStorage.getItem(HELD_KEY) || '[]')); } catch { this.held.set([]); }
  }
  private persistHeld(list: HeldOrder[]): void { this.held.set(list); localStorage.setItem(HELD_KEY, JSON.stringify(list)); }

  holdOrder(): void {
    if (this.cart().length === 0) return;
    const label = this.customerName() || `Order (${this.cart().length} items)`;
    const h: HeldOrder = {
      id: String(Date.now()), label, savedAt: Date.now(), cart: this.cart(),
      orderType: this.orderType(), tableId: this.selectedTable(),
      customerName: this.customerName(), customerPhone: this.customerPhone(), orderNote: this.orderNote(),
      discountType: this.discountType(), discountValue: this.discountValue(), method: this.method(),
    };
    this.persistHeld([h, ...this.held()]);
    this.cart.set([]); this.selectedTable.set(null);
  }
  resumeHeld(h: HeldOrder): void {
    this.cart.set(h.cart); this.orderType.set(h.orderType); this.selectedTable.set(h.tableId);
    this.customerName.set(h.customerName); this.customerPhone.set(h.customerPhone); this.orderNote.set(h.orderNote);
    this.discountType.set(h.discountType); this.discountValue.set(h.discountValue); this.method.set(h.method);
    this.persistHeld(this.held().filter((x) => x.id !== h.id));
    this.showHeld.set(false);
  }
  deleteHeld(h: HeldOrder): void { this.persistHeld(this.held().filter((x) => x.id !== h.id)); }
  openHeld(): void { this.showHeld.set(true); }

  closeReceipt(): void { this.receipt.set(null); }
  openCheckout(): void { this.error.set(null); this.checkout.set(true); }
  closeCheckout(): void { if (this.loading()) return; this.checkout.set(false); }
  print(): void { window.print(); }

  dateTime(iso: string): string {
    return new Date(iso).toLocaleString('en-PG', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
}