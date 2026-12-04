import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Product, Category, ProductVariant, Ingredient } from '../../core/models';
import { formatKina } from '../../core/format';
import { DialogService } from '../../shared/dialog.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'kai-products',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Products</h1>
      <div class="row">
        <input class="input search" placeholder="Search name or SKU…" [(ngModel)]="search" />
        <button class="btn" (click)="toggleView()"><kai-icon name="products"></kai-icon> {{ view() === 'grid' ? 'List' : 'Grid' }}</button>
        <button class="btn" (click)="exportCsv()" [disabled]="filtered().length === 0"><kai-icon name="reports"></kai-icon> Export</button>
        <button class="btn btn-primary" (click)="open()"><kai-icon name="products"></kai-icon> New product</button>
      </div>
    </div>

    <div class="summary">
      <div class="kai-card sum"><div class="sum-label">Products</div><div class="sum-value">{{ products().length }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Active</div><div class="sum-value">{{ activeCount() }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Inactive</div><div class="sum-value">{{ products().length - activeCount() }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Categories</div><div class="sum-value">{{ categories().length }}</div></div>
    </div>

    <div class="tabs">
      <button class="tab" [class.active]="filter() === 'all'" (click)="setFilter('all')">All</button>
      <button class="tab" *ngFor="let c of categories()" [class.active]="filter() === c.id" (click)="setFilter(c.id)">{{ c.name }}</button>
    </div>

    <div class="bulk" *ngIf="selected().size">
      <span>{{ selected().size }} selected</span>
      <button class="btn small" (click)="bulk('activate')">Activate</button>
      <button class="btn small" (click)="bulk('deactivate')">Deactivate</button>
      <button class="btn btn-danger small" (click)="bulk('delete')">Delete</button>
      <button class="btn btn-ghost small" (click)="clearSelection()">Clear</button>
    </div>

    <p class="error" *ngIf="error()">{{ error() }}</p>
    <div class="loading" *ngIf="loading()">Loading…</div>

    <div class="grid-products" *ngIf="!loading() && view() === 'grid'">
      <div class="kai-card product" *ngFor="let p of filtered()" [class.off]="!p.isActive">
        <input type="checkbox" class="sel" [checked]="selected().has(p.id)" (change)="toggleSelect(p.id)" />
        <div class="product-img" *ngIf="p.imageUrl; else ph" [style.background-image]="'url(' + p.imageUrl + ')'"></div>
        <ng-template #ph><div class="product-img placeholder"><kai-icon name="dining"></kai-icon></div></ng-template>
        <div class="info">
          <div class="row spread"><strong>{{ p.name }}</strong><span class="price">{{ money(p.price) }}</span></div>
          <div class="muted small">{{ catName(p.categoryId) }}<span *ngIf="p.sku"> · {{ p.sku }}</span></div>
          <div class="row spread small">
            <span class="margin" [class.bad]="p.margin !== undefined && p.margin < 0">Margin {{ p.margin ?? 0 }}%</span>
            <span class="badge" [class.off]="!p.available">{{ p.available === false ? 'Out' : 'In' }}</span>
          </div>
        </div>
        <div class="row actions">
          <button class="switch" [class.on]="p.isActive" (click)="toggleActive(p)">{{ p.isActive ? 'Active' : 'Inactive' }}</button>
          <button class="btn btn-ghost small" (click)="open(p)">Edit</button>
          <button class="btn btn-ghost small" (click)="duplicate(p)">Copy</button>
          <button class="btn btn-ghost small" (click)="remove(p)">Del</button>
        </div>
      </div>
      <p class="muted empty" *ngIf="filtered().length === 0">No products found.</p>
    </div>

    <div class="kai-card" style="padding:8px 16px" *ngIf="!loading() && view() === 'list'">
      <table class="table">
        <thead><tr><th></th><th>Name</th><th>SKU</th><th>Category</th><th class="amount">Price</th><th class="amount">Cost</th><th class="amount">Margin</th><th>Active</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let p of filtered()">
            <td><input type="checkbox" [checked]="selected().has(p.id)" (change)="toggleSelect(p.id)" /></td>
            <td>{{ p.name }}</td><td>{{ p.sku || '—' }}</td><td>{{ catName(p.categoryId) }}</td>
            <td class="amount">{{ money(p.price) }}</td>
            <td class="amount">{{ money(p.computedCost ?? p.cost ?? 0) }}</td>
            <td class="amount">{{ p.margin ?? 0 }}%</td>
            <td><button class="switch" [class.on]="p.isActive" (click)="toggleActive(p)">{{ p.isActive ? 'Active' : 'Inactive' }}</button></td>
            <td class="row">
              <button class="btn btn-ghost small" (click)="open(p)">Edit</button>
              <button class="btn btn-ghost small" (click)="duplicate(p)">Copy</button>
              <button class="btn btn-ghost small" (click)="remove(p)">Delete</button>
            </td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="filtered().length === 0">No products found.</p>
    </div>

    <div class="overlay" *ngIf="openModal()" (click)="close()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <h3>{{ form.id ? 'Edit product' : 'New product' }}</h3>
        <div class="grid2">
          <div><label>Name</label><input class="input" [(ngModel)]="form.name" /></div>
          <div><label>SKU</label><input class="input" [(ngModel)]="form.sku" /></div>
          <div><label>Category</label>
            <select class="select" [(ngModel)]="form.categoryId">
              <option [ngValue]="null">— None —</option>
              <option *ngFor="let c of categories()" [ngValue]="c.id">{{ c.name }}</option>
            </select>
          </div>
          <div><label>Price (K)</label><input class="input" type="number" [(ngModel)]="form.price" /></div>
          <div><label>Cost (K)</label><input class="input" type="number" [(ngModel)]="form.cost" /></div>
          <div><label>Prep time (min)</label><input class="input" type="number" [(ngModel)]="form.prepTime" /></div>
          <div><label>Sort order</label><input class="input" type="number" [(ngModel)]="form.sortOrder" /></div>
        </div>
        <label>Ingredients (select or type)</label>
        <input class="input" list="ingredient-options" [(ngModel)]="form.ingredients" placeholder="Select or type ingredients (comma separated)" />
        <datalist id="ingredient-options">
          <option *ngFor="let i of ingredients()" [value]="i.name"></option>
        </datalist>

        <label>Variants</label>
        <div class="variant-row" *ngFor="let v of form.variants; let i = index">
          <input class="input" placeholder="Name (e.g. Large)" [(ngModel)]="v.name" />
          <input class="input" type="number" placeholder="+K" [(ngModel)]="v.priceDelta" style="max-width:100px" />
          <button class="btn btn-ghost small" (click)="removeVariant(i)"><kai-icon name="close"></kai-icon></button>
        </div>
        <button class="link small" (click)="addVariant()">+ Add variant</button>

        <label>Image</label>
        <div class="img-picker">
          <div class="img-preview" *ngIf="form.imageUrl; else noImg" [style.background-image]="'url(' + form.imageUrl + ')'"></div>
          <ng-template #noImg><div class="img-preview placeholder">No image</div></ng-template>
          <div class="img-actions">
            <label class="btn btn-ghost file-btn">Choose from device<input type="file" accept="image/*" (change)="onFile($event)" hidden /></label>
            <button type="button" class="btn btn-ghost" *ngIf="form.imageUrl" (click)="form.imageUrl = ''">Remove</button>
          </div>
          <input class="input" placeholder="Or paste an image URL / data URL" [(ngModel)]="form.imageUrl" />
        </div>
        <label class="row"><input type="checkbox" [(ngModel)]="form.isActive" /> Active</label>
        <label class="row"><input type="checkbox" [(ngModel)]="form.needsKitchen" /> Requires kitchen preparation</label>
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
    .search { flex: 1; min-width: 180px; }
    .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; margin-bottom: 16px; }
    .sum { padding: 12px 14px; }
    .sum-label { color: var(--muted); font-size: 13px; }
    .sum-value { font-size: 22px; font-weight: 700; margin-top: 4px; }
    .tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
    .tab { padding: 8px 16px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-weight: 600; color: var(--text); cursor: pointer; transition: background .15s, color .15s, border-color .15s; }
    .tab:hover { border-color: var(--primary); color: var(--primary); }
    .tab.active { background: var(--primary); color: #fff; border-color: var(--primary); box-shadow: 0 4px 12px rgba(185,28,28,.25); }
    .bulk { display: flex; align-items: center; gap: 8px; background: var(--primary-soft); color: var(--primary); padding: 8px 12px; border-radius: 10px; margin-bottom: 12px; font-weight: 600; flex-wrap: wrap; }
    .grid-products { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 14px; }
    .product { position: relative; padding: 0; overflow: hidden; }
    .product.off { opacity: .6; }
    .product .sel { position: absolute; top: 8px; left: 8px; z-index: 2; width: 18px; height: 18px; }
    .product-img { width: 100%; height: 120px; background-size: cover; background-repeat: no-repeat; background-position: center; }
    .product-img.placeholder { display: grid; place-items: center; background: var(--bg); color: var(--muted); font-size: 28px; }
    .info { padding: 10px; display: flex; flex-direction: column; gap: 4px; }
    .price { color: var(--primary); font-weight: 700; }
    .margin.bad { color: var(--danger); }
    .actions { gap: 6px; padding: 0 10px 10px; flex-wrap: wrap; }
    .switch { padding: 4px 10px; border-radius: 999px; border: 1px solid var(--border); background: var(--bg); font-size: 12px; font-weight: 600; cursor: pointer; }
    .switch.on { background: #dcfce7; color: #15803d; border-color: #86efac; }
    .badge { padding: 2px 8px; border-radius: 999px; background: #dcfce7; color: #15803d; font-size: 11px; font-weight: 600; }
    .badge.off { background: #fee2e2; color: #b91c1c; }
    .small { font-size: 12px; }
    .btn.small { padding: 4px 8px; }
    .empty { text-align: center; padding: 24px 0; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .loading { color: var(--muted); padding: 30px; text-align: center; }
    .table .amount { text-align: right; white-space: nowrap; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 520px; max-height: 90vh; overflow-y: auto; padding: 20px; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
    .variant-row { display: flex; gap: 8px; margin-bottom: 8px; align-items: center; }
    .img-picker { display: flex; flex-direction: column; gap: 10px; }
    .img-preview { width: 100%; height: 140px; border-radius: 12px; border: 1px solid var(--border); background-size: cover; background-repeat: no-repeat; background-position: center; background-color: var(--bg); display: grid; place-items: center; color: var(--muted); }
    .img-actions { display: flex; gap: 10px; }
    .file-btn { cursor: pointer; }
    .btn-danger { background: var(--danger); color: #fff; border-color: var(--danger); }
    .link { background: none; border: none; color: var(--primary); font-weight: 600; cursor: pointer; padding: 0; }
    @media (max-width: 640px) { .grid2 { grid-template-columns: 1fr; } }
  `],
})
export class ProductsComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  products = signal<Product[]>([]);
  categories = signal<Category[]>([]);
  ingredients = signal<Ingredient[]>([]);
  openModal = signal(false);
  loading = signal(true);
  error = signal<string | null>(null);
  search = signal('');
  filter = signal<string>('all');
  view = signal<'grid' | 'list'>('grid');
  selected = signal<Set<string>>(new Set());
  money = formatKina;

  form: Partial<Product> & { id?: string; variants: ProductVariant[] } = { variants: [] };

  filtered = computed(() => {
    const f = this.filter();
    const q = this.search().trim().toLowerCase();
    return this.products().filter((p) => {
      if (f !== 'all' && p.categoryId !== f) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || String(p.sku ?? '').toLowerCase().includes(q);
    });
  });
  activeCount = computed(() => this.products().filter((p) => p.isActive).length);

  ngOnInit(): void {
    this.load();
    this.api.get<Category[]>('/api/categories').subscribe((c) => this.categories.set(c));
    this.api.get<Ingredient[]>('/api/inventory/ingredients').subscribe((i) => this.ingredients.set(i));
  }

  load(silent = false): void {
    if (!silent) this.loading.set(true);
    this.api.get<Product[]>('/api/products').subscribe({
      next: (p) => { this.products.set(p); this.loading.set(false); },
      error: (e) => { this.error.set(e?.error?.error ?? 'Failed to load products'); this.loading.set(false); },
    });
  }

  catName(id: string | null): string { return this.categories().find((c) => c.id === id)?.name ?? '—'; }
  setFilter(f: string): void { this.filter.set(f); }
  toggleView(): void { this.view.set(this.view() === 'grid' ? 'list' : 'grid'); }

  open(p?: Product): void {
    this.form = p
      ? { ...p, variants: (p.variants ?? []).map((v) => ({ ...v })) }
      : { name: '', sku: '', price: 0, cost: 0, prepTime: 0, sortOrder: 0, categoryId: null, isActive: true, needsKitchen: true, imageUrl: '', ingredients: '', variants: [] };
    this.openModal.set(true);
    this.error.set(null);
  }
  close(): void { this.openModal.set(false); }

  addVariant(): void { this.form.variants = [...(this.form.variants ?? []), { name: '', priceDelta: 0 }]; }
  removeVariant(i: number): void { this.form.variants = (this.form.variants ?? []).filter((_, idx) => idx !== i); }

  onFile(evt: Event): void {
    const input = evt.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { this.error.set('Please select an image file'); return; }
    if (file.size > 8 * 1024 * 1024) { this.error.set('Image must be 8MB or smaller'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 1024;
        let width = img.width; let height = img.height;
        if (width > max || height > max) {
          if (width >= height) { height = Math.round((height * max) / width); width = max; }
          else { width = Math.round((width * max) / height); height = max; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) { this.form.imageUrl = String(reader.result); return; }
        ctx.drawImage(img, 0, 0, width, height);
        this.form.imageUrl = canvas.toDataURL('image/jpeg', 0.82);
        this.error.set(null);
      };
      img.onerror = () => this.error.set('Could not read that image');
      img.src = String(reader.result);
    };
    reader.onerror = () => this.error.set('Could not read that file');
    reader.readAsDataURL(file);
    input.value = '';
  }

  save(): void {
    const body = {
      name: this.form.name, sku: this.form.sku || null, price: Number(this.form.price), cost: Number(this.form.cost ?? 0),
      categoryId: this.form.categoryId || null, imageUrl: this.form.imageUrl || null,
      ingredients: this.form.ingredients || null, prepTime: Number(this.form.prepTime ?? 0),
      sortOrder: Number(this.form.sortOrder ?? 0), isActive: this.form.isActive, needsKitchen: this.form.needsKitchen !== false,
      variants: (this.form.variants ?? []).filter((v) => v.name && v.name.trim()),
    };
    const req = this.form.id ? this.api.put(`/api/products/${this.form.id}`, body) : this.api.post('/api/products', body);
    req.subscribe({ next: () => { this.close(); this.load(true); }, error: (e) => this.error.set(e.error?.error ?? 'Failed') });
  }

  toggleActive(p: Product): void {
    this.api.put(`/api/products/${p.id}`, { isActive: !p.isActive }).subscribe({ next: () => this.load(true), error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }

  duplicate(p: Product): void {
    const body = {
      name: `${p.name} (copy)`, sku: p.sku ?? null, price: p.price, cost: p.cost ?? 0, categoryId: p.categoryId,
      imageUrl: p.imageUrl, ingredients: p.ingredients, prepTime: p.prepTime, sortOrder: p.sortOrder,
      isActive: p.isActive, variants: p.variants ?? [],
    };
    this.api.post('/api/products', body).subscribe({ next: () => this.load(true), error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }

  toggleSelect(id: string): void {
    this.selected.update((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }
  clearSelection(): void { this.selected.set(new Set()); }

  bulk(action: 'activate' | 'deactivate' | 'delete'): void {
    const ids = [...this.selected()];
    if (ids.length === 0) return;
    if (action === 'delete') {
      this.dialog.confirm({ title: 'Delete products', message: `Delete ${ids.length} products?`, danger: true }).then((ok) => {
        if (!ok) return;
        Promise.all(ids.map((id) => this.api.delete(`/api/products/${id}`).toPromise())).then(() => { this.clearSelection(); this.load(true); });
      });
      return;
    }
    const isActive = action === 'activate';
    Promise.all(ids.map((id) => this.api.put(`/api/products/${id}`, { isActive }).toPromise())).then(() => { this.clearSelection(); this.load(true); });
  }

  async remove(p: Product): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete product', message: `Delete ${p.name}?`, danger: true }))) return;
    this.api.delete(`/api/products/${p.id}`).subscribe({ next: () => this.load(true) });
  }

  exportCsv(): void {
    const head = ['Name', 'SKU', 'Category', 'Price', 'Cost', 'PrepTime', 'Active'];
    const body = this.filtered().map((p) => [p.name, p.sku ?? '', this.catName(p.categoryId), p.price, p.computedCost ?? p.cost ?? 0, p.prepTime, p.isActive ? 'Yes' : 'No'].join(','));
    const csv = [head.join(','), ...body].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'products.csv'; a.click();
    URL.revokeObjectURL(url);
  }
}