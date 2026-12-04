import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Recipe, Product, Ingredient } from '../../core/models';
import { formatKina } from '../../core/format';
import { DialogService } from '../../shared/dialog.service';
import { IconComponent } from '../../shared/icon.component';

interface Group { productId: string; name: string; price: number; cost: number; canMake: boolean; recipes: Recipe[] }

@Component({
  selector: 'kai-recipes',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Recipes</h1>
      <div class="row">
        <input class="input search" placeholder="Search product…" [(ngModel)]="search" />
        <button class="btn btn-primary" (click)="openAdd()"><kai-icon name="recipes"></kai-icon> Add ingredient</button>
      </div>
    </div>

    <div class="summary">
      <div class="kai-card sum"><div class="sum-label">With recipes</div><div class="sum-value">{{ groups().length }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Recipe lines</div><div class="sum-value">{{ recipes().length }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Missing recipes</div><div class="sum-value">{{ missing() }}</div></div>
    </div>

    <p class="error" *ngIf="error()">{{ error() }}</p>
    <div class="loading" *ngIf="loading()">Loading…</div>

    <div class="grid-recipes" *ngIf="!loading()">
      <div class="kai-card recipe-card" *ngFor="let g of filteredGroups()">
        <div class="row spread">
          <div class="grow"><strong>{{ g.name }}</strong><div class="muted small">Price {{ money(g.price) }} · Cost {{ money(g.cost) }}</div></div>
          <span class="badge" [class.off]="!g.canMake">{{ g.canMake ? 'Can make' : 'Low stock' }}</span>
        </div>
        <div class="margin" [class.bad]="g.price > 0 && (g.price - g.cost) < 0">Margin {{ margin(g) }}%</div>
        <div class="rows">
          <div class="rrow" *ngFor="let r of g.recipes">
            <span class="grow">{{ r.ingredientName || ingName(r.ingredientId) }} <span class="muted small">× {{ r.quantityRequired }} {{ r.unit }}</span></span>
            <span class="linecost">{{ money(r.lineCost ?? 0) }}</span>
            <span class="badge mini" [class.off]="r.canMake === false">{{ r.canMake === false ? 'Low' : 'OK' }}</span>
            <button class="btn btn-ghost small" (click)="openEdit(r)">Edit</button>
            <button class="btn btn-ghost small" (click)="remove(r)">Del</button>
          </div>
          <p class="muted small" *ngIf="g.recipes.length === 0">No ingredients.</p>
        </div>
      </div>
      <p class="muted empty" *ngIf="filteredGroups().length === 0">No recipes found.</p>
    </div>

    <div class="overlay" *ngIf="openModal()" (click)="close()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <h3>{{ form.id ? 'Edit ingredient' : 'Add ingredient' }}</h3>
        <label>Product</label>
        <select class="select" [(ngModel)]="form.productId" [disabled]="!!form.id">
          <option [ngValue]="''">Select product…</option>
          <option *ngFor="let p of products()" [ngValue]="p.id">{{ p.name }}</option>
        </select>
        <label>Ingredient</label>
        <select class="select" [(ngModel)]="form.ingredientId">
          <option [ngValue]="''">Select ingredient…</option>
          <option *ngFor="let i of ingredients()" [ngValue]="i.id">{{ i.name }}</option>
        </select>
        <label>Quantity required</label>
        <input class="input" type="number" [(ngModel)]="form.quantityRequired" />
        <label>Prep steps</label>
        <input class="input" [(ngModel)]="form.prepSteps" placeholder="e.g. grill 5 min" />
        <label>Allergens</label>
        <input class="input" [(ngModel)]="form.allergens" placeholder="e.g. gluten, dairy" />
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
    .search { flex: 1; min-width: 160px; }
    .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-bottom: 16px; }
    .sum { padding: 12px 14px; }
    .sum-label { color: var(--muted); font-size: 13px; }
    .sum-value { font-size: 22px; font-weight: 700; margin-top: 4px; }
    .grid-recipes { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 14px; }
    .recipe-card { padding: 14px; }
    .grow { flex: 1; min-width: 0; }
    .margin { font-size: 12px; font-weight: 600; color: var(--success); margin-top: 4px; }
    .margin.bad { color: var(--danger); }
    .rows { margin-top: 10px; border-top: 1px solid var(--border); }
    .rrow { display: flex; align-items: center; gap: 8px; padding: 8px 0; border-bottom: 1px solid var(--border); font-size: 13px; }
    .rrow:last-child { border-bottom: none; }
    .linecost { font-weight: 600; }
    .badge { padding: 2px 8px; border-radius: 999px; background: #dcfce7; color: #15803d; font-size: 11px; font-weight: 600; white-space: nowrap; }
    .badge.off { background: #fee2e2; color: #b91c1c; }
    .badge.mini { padding: 1px 6px; font-size: 10px; }
    .small { font-size: 12px; }
    .btn.small { padding: 3px 8px; font-size: 12px; }
    .empty { text-align: center; padding: 24px 0; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .loading { color: var(--muted); padding: 30px; text-align: center; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 440px; max-height: 90vh; overflow-y: auto; padding: 20px; }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
  `],
})
export class RecipesComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  recipes = signal<Recipe[]>([]);
  products = signal<Product[]>([]);
  ingredients = signal<Ingredient[]>([]);
  search = signal('');
  loading = signal(true);
  error = signal<string | null>(null);
  openModal = signal(false);
  money = formatKina;
  form: { id?: string; productId: string; ingredientId: string; quantityRequired: number; prepSteps: string; allergens: string } = {
    productId: '', ingredientId: '', quantityRequired: 1, prepSteps: '', allergens: '',
  };

  groups = computed<Group[]>(() => {
    const map = new Map<string, Group>();
    for (const r of this.recipes()) {
      const g = map.get(r.productId) ?? { productId: r.productId, name: r.productName ?? '—', price: Number(r.productPrice ?? 0), cost: 0, canMake: true, recipes: [] };
      g.recipes.push(r);
      g.cost += Number(r.lineCost ?? 0);
      if (r.canMake === false) g.canMake = false;
      map.set(r.productId, g);
    }
    return [...map.values()].map((g) => ({ ...g, cost: Math.round(g.cost * 100) / 100 }));
  });

  filteredGroups = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.groups().filter((g) => !q || g.name.toLowerCase().includes(q));
  });

  missing = computed(() => this.products().filter((p) => !this.recipes().some((r) => r.productId === p.id)).length);

  ngOnInit(): void {
    this.load();
    this.api.get<Product[]>('/api/products').subscribe((p) => this.products.set(p));
    this.api.get<Ingredient[]>('/api/inventory/ingredients').subscribe((i) => this.ingredients.set(i));
  }

  load(silent = false): void {
    if (!silent) this.loading.set(true);
    this.api.get<Recipe[]>('/api/recipes').subscribe({
      next: (r) => { this.recipes.set(r); this.loading.set(false); },
      error: (e) => { this.error.set(e?.error?.error ?? 'Failed to load recipes'); this.loading.set(false); },
    });
  }

  ingName(id: string): string { return this.ingredients().find((i) => i.id === id)?.name ?? '—'; }
  margin(g: Group): number { return g.price > 0 ? Math.round(((g.price - g.cost) / g.price) * 100) : 0; }

  openAdd(): void {
    this.form = { productId: '', ingredientId: '', quantityRequired: 1, prepSteps: '', allergens: '' };
    this.openModal.set(true);
    this.error.set(null);
  }
  openEdit(r: Recipe): void {
    this.form = { id: r.id, productId: r.productId, ingredientId: r.ingredientId, quantityRequired: r.quantityRequired, prepSteps: r.prepSteps ?? '', allergens: r.allergens ?? '' };
    this.openModal.set(true);
    this.error.set(null);
  }
  close(): void { this.openModal.set(false); }

  save(): void {
    if (!this.form.productId || !this.form.ingredientId) { this.error.set('Select product and ingredient'); return; }
    const body = {
      productId: this.form.productId, ingredientId: this.form.ingredientId,
      quantityRequired: Number(this.form.quantityRequired), prepSteps: this.form.prepSteps || null, allergens: this.form.allergens || null,
    };
    const req = this.form.id ? this.api.put(`/api/recipes/${this.form.id}`, body) : this.api.post('/api/recipes', body);
    req.subscribe({
      next: () => { this.close(); this.load(true); this.api.get<Product[]>('/api/products').subscribe((p) => this.products.set(p)); },
      error: (e) => this.error.set(e.error?.error ?? 'Failed'),
    });
  }

  async remove(r: Recipe): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete ingredient', message: `Remove ${r.ingredientName ?? 'ingredient'} from this recipe?`, danger: true }))) return;
    this.api.delete(`/api/recipes/${r.id}`).subscribe({ next: () => this.load(true) });
  }
}