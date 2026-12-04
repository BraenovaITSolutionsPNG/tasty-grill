import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Category, Product } from '../../core/models';
import { DialogService } from '../../shared/dialog.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'kai-categories',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Categories</h1>
      <div class="row">
        <input class="input search" placeholder="Search categories…" [(ngModel)]="search" />
        <button class="btn btn-primary" (click)="open()"><kai-icon name="categories"></kai-icon> New category</button>
      </div>
    </div>

    <div class="summary">
      <div class="kai-card sum"><div class="sum-label">Categories</div><div class="sum-value">{{ categories().length }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Products</div><div class="sum-value">{{ products().length }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Uncategorized</div><div class="sum-value">{{ uncategorized() }}</div></div>
    </div>

    <p class="error" *ngIf="error()">{{ error() }}</p>
    <div class="loading" *ngIf="loading()">Loading…</div>

    <div class="grid-cats" *ngIf="!loading()">
      <div class="kai-card cat" *ngFor="let c of filtered(); let i = index" [class.off]="c.isActive === false">
        <div class="cat-head">
          <div class="cat-img" *ngIf="c.imageUrl; else dot" [style.background-image]="'url(' + c.imageUrl + ')'"></div>
          <ng-template #dot><div class="cat-img placeholder" [style.background]="c.color || 'var(--primary-soft)'"><kai-icon name="categories"></kai-icon></div></ng-template>
          <div class="grow">
            <div class="row spread"><strong>{{ c.name }}</strong><span class="count">{{ c.productCount ?? 0 }}</span></div>
            <div class="muted small" *ngIf="c.description">{{ c.description }}</div>
          </div>
        </div>
        <div class="row actions">
          <button class="switch" [class.on]="c.isActive !== false" (click)="toggleActive(c)">{{ c.isActive === false ? 'Hidden' : 'Active' }}</button>
          <button class="btn btn-ghost small" (click)="openAssign(c)">Assign</button>
          <button class="btn btn-ghost small" (click)="open(c)">Edit</button>
          <div class="reorder">
            <button class="btn btn-ghost small" (click)="move(i, -1)" [disabled]="i === 0">▲</button>
            <button class="btn btn-ghost small" (click)="move(i, 1)" [disabled]="i === filtered().length - 1">▼</button>
          </div>
          <button class="btn btn-ghost small" (click)="remove(c)">Del</button>
        </div>
      </div>
      <p class="muted empty" *ngIf="filtered().length === 0">No categories found.</p>
    </div>

    <div class="overlay" *ngIf="openModal()" (click)="close()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <h3>{{ form.id ? 'Edit category' : 'New category' }}</h3>
        <label>Name</label><input class="input" [(ngModel)]="form.name" />
        <label>Description</label><input class="input" [(ngModel)]="form.description" />
        <div class="grid2">
          <div><label>Color</label><input class="input color" type="color" [(ngModel)]="form.color" /></div>
          <div><label>Sort order</label><input class="input" type="number" [(ngModel)]="form.sortOrder" /></div>
        </div>
        <label>Parent category</label>
        <select class="select" [(ngModel)]="form.parentId">
          <option [ngValue]="null">— None —</option>
          <option *ngFor="let c of categories()" [ngValue]="c.id" [disabled]="c.id === form.id">{{ c.name }}</option>
        </select>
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
        <p class="error" *ngIf="error()">{{ error() }}</p>
        <div class="row" style="margin-top:14px; justify-content:flex-end">
          <button class="btn btn-ghost" (click)="close()">Cancel</button>
          <button class="btn btn-primary" (click)="save()">Save</button>
        </div>
      </div>
    </div>

    <div class="overlay" *ngIf="assigning() as c" (click)="closeAssign()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <div class="row spread"><h3 style="margin:0">Assign products to {{ c.name }}</h3><button class="btn btn-ghost small" (click)="closeAssign()"><kai-icon name="close"></kai-icon></button></div>
        <p class="muted small">Select products to move into this category.</p>
        <div class="assign-list">
          <label class="assign-row" *ngFor="let p of products()">
            <input type="checkbox" [checked]="p.categoryId === c.id" (change)="toggleAssign(p.id)" />
            <span class="grow">{{ p.name }}</span>
            <span class="muted small">{{ catName(p.categoryId) }}</span>
          </label>
        </div>
        <div class="row" style="margin-top:14px; justify-content:flex-end">
          <button class="btn btn-ghost" (click)="closeAssign()">Cancel</button>
          <button class="btn btn-primary" (click)="saveAssign(c)">Assign</button>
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
    .grid-cats { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 14px; }
    .cat { padding: 14px; }
    .cat.off { opacity: .6; }
    .cat-head { display: flex; gap: 10px; align-items: center; }
    .cat-img { width: 44px; height: 44px; border-radius: 10px; background-size: cover; background-position: center; flex: 0 0 auto; display: grid; place-items: center; color: #fff; }
    .cat-img.placeholder { color: rgba(255,255,255,.9); }
    .grow { flex: 1; min-width: 0; }
    .count { background: var(--primary-soft); color: var(--primary); border-radius: 999px; padding: 1px 8px; font-size: 12px; font-weight: 700; }
    .actions { gap: 6px; margin-top: 10px; flex-wrap: wrap; align-items: center; }
    .switch { padding: 4px 10px; border-radius: 999px; border: 1px solid var(--border); background: var(--bg); font-size: 12px; font-weight: 600; cursor: pointer; }
    .switch.on { background: #dcfce7; color: #15803d; border-color: #86efac; }
    .reorder { display: inline-flex; gap: 2px; }
    .small { font-size: 12px; }
    .btn.small { padding: 4px 8px; }
    .empty { text-align: center; padding: 24px 0; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .loading { color: var(--muted); padding: 30px; text-align: center; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 480px; max-height: 90vh; overflow-y: auto; padding: 20px; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
    .color { padding: 4px; height: 40px; }
    .img-picker { display: flex; flex-direction: column; gap: 10px; }
    .img-preview { width: 100%; height: 130px; border-radius: 12px; border: 1px solid var(--border); background-size: cover; background-repeat: no-repeat; background-position: center; background-color: var(--bg); display: grid; place-items: center; color: var(--muted); }
    .img-actions { display: flex; gap: 10px; }
    .file-btn { cursor: pointer; }
    .assign-list { max-height: 320px; overflow-y: auto; border: 1px solid var(--border); border-radius: 10px; padding: 6px 10px; }
    .assign-row { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--border); font-weight: 400; }
    .assign-row:last-child { border-bottom: none; }
  `],
})
export class CategoriesComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  categories = signal<Category[]>([]);
  products = signal<Product[]>([]);
  search = signal('');
  loading = signal(true);
  error = signal<string | null>(null);
  openModal = signal(false);
  assigning = signal<Category | null>(null);
  assignSel = signal<Set<string>>(new Set());
  form: Partial<Category> & { id?: string } = {};

  filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.categories().filter((c) => !q || c.name.toLowerCase().includes(q));
  });
  uncategorized = computed(() => this.products().filter((p) => !p.categoryId).length);

  ngOnInit(): void { this.load(); }

  load(silent = false): void {
    if (!silent) this.loading.set(true);
    this.error.set(null);
    this.api.get<Category[]>('/api/categories').subscribe({
      next: (c) => { this.categories.set(c); this.loading.set(false); },
      error: (e) => { this.error.set(e?.error?.error ?? 'Failed to load categories'); this.loading.set(false); },
    });
    if (this.products().length === 0) this.api.get<Product[]>('/api/products').subscribe((p) => this.products.set(p));
  }

  catName(id: string | null): string { return this.categories().find((c) => c.id === id)?.name ?? '—'; }

  open(c?: Category): void {
    this.form = c ? { ...c } : { name: '', description: '', color: '#0f766e', sortOrder: this.categories().length + 1, imageUrl: '', isActive: true, parentId: null };
    this.openModal.set(true);
    this.error.set(null);
  }
  close(): void { this.openModal.set(false); }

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
      name: this.form.name, description: this.form.description || null, color: this.form.color || null,
      imageUrl: this.form.imageUrl || null, isActive: this.form.isActive, parentId: this.form.parentId || null,
      sortOrder: Number(this.form.sortOrder ?? 0),
    };
    const req = this.form.id ? this.api.put(`/api/categories/${this.form.id}`, body) : this.api.post('/api/categories', body);
    req.subscribe({ next: () => { this.close(); this.load(true); }, error: (e) => this.error.set(e.error?.error ?? 'Failed') });
  }

  toggleActive(c: Category): void {
    this.api.put(`/api/categories/${c.id}`, { isActive: c.isActive === false }).subscribe({ next: () => this.load(true), error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }

  move(i: number, dir: -1 | 1): void {
    const list = this.filtered();
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const a = list[i]; const b = list[j];
    const aOrder = a.sortOrder; const bOrder = b.sortOrder;
    this.api.put(`/api/categories/${a.id}`, { sortOrder: bOrder }).subscribe({
      next: () => this.api.put(`/api/categories/${b.id}`, { sortOrder: aOrder }).subscribe({ next: () => this.load(true) }),
    });
  }

  openAssign(c: Category): void {
    this.assigning.set(c);
    this.assignSel.set(new Set(this.products().filter((p) => p.categoryId === c.id).map((p) => p.id)));
  }
  closeAssign(): void { this.assigning.set(null); this.assignSel.set(new Set()); }
  toggleAssign(id: string): void {
    this.assignSel.update((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }
  saveAssign(c: Category): void {
    this.api.post(`/api/categories/${c.id}/assign`, { productIds: [...this.assignSel()] }).subscribe({
      next: () => { this.closeAssign(); this.load(true); this.api.get<Product[]>('/api/products').subscribe((p) => this.products.set(p)); },
      error: (e) => this.error.set(e?.error?.error ?? 'Failed'),
    });
  }

  async remove(c: Category): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete category', message: `Delete ${c.name}? Products will become uncategorized.`, danger: true }))) return;
    this.api.delete(`/api/categories/${c.id}`).subscribe({ next: () => this.load(true) });
  }
}