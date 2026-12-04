import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Promotion } from '../../core/models';
import { formatKina } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';
import { DialogService } from '../../shared/dialog.service';

@Component({
  selector: 'kai-promotions',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Promotions</h1>
      <div class="row">
        <input class="input search" placeholder="Search title…" [(ngModel)]="search" />
        <select class="select" [(ngModel)]="filter" style="max-width:130px">
          <option value="all">All</option><option value="active">Active</option><option value="hidden">Hidden</option>
        </select>
        <button class="btn" (click)="exportCsv()" [disabled]="filtered().length === 0"><kai-icon name="reports"></kai-icon></button>
        <button class="btn btn-primary" (click)="open()"><kai-icon name="promotions"></kai-icon> New slide</button>
      </div>
    </div>

    <div class="summary">
      <div class="kai-card sum"><div class="sum-label">Slides</div><div class="sum-value">{{ promotions().length }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Active</div><div class="sum-value">{{ activeCount() }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Hidden</div><div class="sum-value">{{ promotions().length - activeCount() }}</div></div>
    </div>

    <p class="error" *ngIf="error()">{{ error() }}</p>
    <div class="loading" *ngIf="loading()">Loading…</div>

    <div class="grid" *ngIf="!loading()">
      <div class="kai-card promo" *ngFor="let p of filtered(); let i = index" [class.off]="!p.isActive">
        <div class="promo-img" *ngIf="p.imageUrl; else ph" [style.background-image]="'url(' + p.imageUrl + ')'"></div>
        <ng-template #ph><div class="promo-img placeholder"><kai-icon name="promotions"></kai-icon></div></ng-template>
        <div class="promo-body">
          <strong>{{ p.title }}</strong>
          <div class="muted small">{{ p.subtitle }}</div>
          <div class="badges">
            <span class="badge" [class.off]="!p.isActive">{{ p.isActive ? 'Active' : 'Hidden' }}</span>
            <span class="badge disc" *ngIf="p.discountType && p.discountType !== 'none'">{{ p.discountType === 'percent' ? p.discountValue + '%' : money(p.discountValue) }} off</span>
            <span class="badge" *ngIf="p.startDate || p.endDate">{{ p.startDate || '…' }} → {{ p.endDate || '…' }}</span>
            <span class="badge" *ngIf="p.usageLimit">Used {{ p.usageCount || 0 }}/{{ p.usageLimit }}</span>
            <span class="badge place">{{ p.placement || 'banner' }}</span>
          </div>
          <div class="row actions">
            <button class="switch" [class.on]="p.isActive" (click)="toggleActive(p)">{{ p.isActive ? 'Active' : 'Hidden' }}</button>
            <div class="reorder">
              <button class="btn btn-ghost small" (click)="move(i, -1)" [disabled]="i === 0">▲</button>
              <button class="btn btn-ghost small" (click)="move(i, 1)" [disabled]="i === filtered().length - 1">▼</button>
            </div>
            <button class="btn btn-ghost small" (click)="open(p)">Edit</button>
            <button class="btn btn-ghost small" (click)="remove(p)">Del</button>
          </div>
        </div>
      </div>
      <p class="muted empty" *ngIf="filtered().length === 0">No promotions.</p>
    </div>

    <div class="overlay" *ngIf="openModal()" (click)="close()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <h3>{{ form.id ? 'Edit slide' : 'New slide' }}</h3>
        <label>Title</label><input class="input" [(ngModel)]="form.title" />
        <label>Subtitle</label><input class="input" [(ngModel)]="form.subtitle" />
        <div class="grid2">
          <div><label>Start date</label><input class="input" type="date" [(ngModel)]="form.startDate" /></div>
          <div><label>End date</label><input class="input" type="date" [(ngModel)]="form.endDate" /></div>
          <div><label>Discount type</label>
            <select class="select" [(ngModel)]="form.discountType">
              <option value="none">None</option><option value="percent">Percent %</option><option value="amount">Amount K</option>
            </select>
          </div>
          <div><label>Discount value</label><input class="input" type="number" [(ngModel)]="form.discountValue" /></div>
          <div><label>Usage limit (0 = ∞)</label><input class="input" type="number" [(ngModel)]="form.usageLimit" /></div>
          <div><label>Placement</label>
            <select class="select" [(ngModel)]="form.placement">
              <option value="banner">Banner</option><option value="menu">Menu</option>
            </select>
          </div>
          <div><label>Sort order</label><input class="input" type="number" [(ngModel)]="form.sortOrder" /></div>
        </div>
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
  `,
  styles: [`
    h1 { font-size: 24px; }
    .search { flex: 1; min-width: 140px; }
    .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; margin-bottom: 16px; }
    .sum { padding: 12px 14px; }
    .sum-label { color: var(--muted); font-size: 13px; }
    .sum-value { font-size: 22px; font-weight: 700; margin-top: 4px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 14px; }
    .promo { overflow: hidden; }
    .promo.off { opacity: .6; }
    .promo-img { width: 100%; height: 120px; background-size: cover; background-repeat: no-repeat; background-position: center; display: grid; place-items: center; font-size: 28px; }
    .promo-img.placeholder { background: var(--bg); color: var(--muted); }
    .promo-body { padding: 12px; display: flex; flex-direction: column; gap: 8px; }
    .badges { display: flex; gap: 6px; flex-wrap: wrap; }
    .badge { padding: 2px 8px; border-radius: 999px; background: #dcfce7; color: #15803d; font-size: 11px; font-weight: 600; white-space: nowrap; }
    .badge.off { background: #fee2e2; color: #b91c1c; }
    .badge.disc { background: #fef3c7; color: #b45309; }
    .badge.place { background: var(--primary-soft); color: var(--primary); }
    .actions { gap: 6px; flex-wrap: wrap; align-items: center; }
    .switch { padding: 4px 10px; border-radius: 999px; border: 1px solid var(--border); background: var(--bg); font-size: 12px; font-weight: 600; cursor: pointer; }
    .switch.on { background: #dcfce7; color: #15803d; border-color: #86efac; }
    .reorder { display: inline-flex; gap: 2px; }
    .small { font-size: 12px; }
    .btn.small { padding: 4px 8px; }
    .empty { text-align: center; padding: 24px 0; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .loading { color: var(--muted); padding: 30px; text-align: center; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 520px; max-height: 90vh; overflow-y: auto; padding: 20px; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
    .img-picker { display: flex; flex-direction: column; gap: 10px; }
    .img-preview { width: 100%; height: 130px; border-radius: 12px; border: 1px solid var(--border); background-size: cover; background-repeat: no-repeat; background-position: center; background-color: var(--bg); display: grid; place-items: center; color: var(--muted); }
    .img-actions { display: flex; gap: 10px; }
    .file-btn { cursor: pointer; }
  `],
})
export class PromotionsComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  promotions = signal<Promotion[]>([]);
  search = signal('');
  filter = 'all';
  loading = signal(true);
  error = signal<string | null>(null);
  openModal = signal(false);
  money = formatKina;

  form: { id?: string; title: string; subtitle: string; imageUrl: string; sortOrder: number; isActive: boolean; startDate: string; endDate: string; discountType: 'none' | 'percent' | 'amount'; discountValue: number; usageLimit: number; placement: 'banner' | 'menu' } = {
    title: '', subtitle: '', imageUrl: '', sortOrder: 0, isActive: true, startDate: '', endDate: '', discountType: 'none', discountValue: 0, usageLimit: 0, placement: 'banner',
  };

  filtered = computed(() => {
    const f = this.filter;
    const q = this.search().trim().toLowerCase();
    return this.promotions().filter((p) => {
      if (f === 'active' && !p.isActive) return false;
      if (f === 'hidden' && p.isActive) return false;
      if (!q) return true;
      return p.title.toLowerCase().includes(q) || (p.subtitle ?? '').toLowerCase().includes(q);
    });
  });
  activeCount = computed(() => this.promotions().filter((p) => p.isActive).length);

  ngOnInit(): void { this.load(); }
  load(silent = false): void {
    if (!silent) this.loading.set(true);
    this.api.get<Promotion[]>('/api/promotions').subscribe({
      next: (p) => { this.promotions.set(p); this.loading.set(false); },
      error: (e) => { this.error.set(e?.error?.error ?? 'Failed to load promotions'); this.loading.set(false); },
    });
  }

  open(p?: Promotion): void {
    this.form = p
      ? { id: p.id, title: p.title, subtitle: p.subtitle ?? '', imageUrl: p.imageUrl ?? '', sortOrder: p.sortOrder, isActive: p.isActive, startDate: p.startDate ?? '', endDate: p.endDate ?? '', discountType: p.discountType ?? 'none', discountValue: p.discountValue ?? 0, usageLimit: p.usageLimit ?? 0, placement: p.placement ?? 'banner' }
      : { title: '', subtitle: '', imageUrl: '', sortOrder: this.promotions().length, isActive: true, startDate: '', endDate: '', discountType: 'none', discountValue: 0, usageLimit: 0, placement: 'banner' };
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
        const max = 1920;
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
      title: this.form.title, subtitle: this.form.subtitle || null, imageUrl: this.form.imageUrl || null,
      sortOrder: Number(this.form.sortOrder), isActive: this.form.isActive,
      startDate: this.form.startDate || null, endDate: this.form.endDate || null,
      discountType: this.form.discountType, discountValue: Number(this.form.discountValue), usageLimit: Number(this.form.usageLimit), placement: this.form.placement,
    };
    const req = this.form.id ? this.api.put(`/api/promotions/${this.form.id}`, body) : this.api.post('/api/promotions', body);
    req.subscribe({ next: () => { this.close(); this.load(true); }, error: (e) => this.error.set(e.error?.error ?? 'Failed') });
  }

  toggleActive(p: Promotion): void {
    this.api.put(`/api/promotions/${p.id}`, { isActive: !p.isActive }).subscribe({ next: () => this.load(true), error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }

  move(i: number, dir: -1 | 1): void {
    const list = this.filtered();
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const a = list[i]; const b = list[j];
    const aOrder = a.sortOrder; const bOrder = b.sortOrder;
    this.api.put(`/api/promotions/${a.id}`, { sortOrder: bOrder }).subscribe({
      next: () => this.api.put(`/api/promotions/${b.id}`, { sortOrder: aOrder }).subscribe({ next: () => this.load(true) }),
    });
  }

  async remove(p: Promotion): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete promotion', message: `Delete "${p.title}"?`, danger: true }))) return;
    this.api.delete(`/api/promotions/${p.id}`).subscribe({ next: () => this.load(true) });
  }

  exportCsv(): void {
    const head = ['Title', 'Subtitle', 'Active', 'Start', 'End', 'Discount', 'Value', 'Usage', 'Placement'];
    const body = this.filtered().map((p) => [p.title, (p.subtitle ?? '').replace(/,/g, ' '), p.isActive ? 'Yes' : 'No', p.startDate ?? '', p.endDate ?? '', p.discountType ?? 'none', p.discountValue ?? 0, `${p.usageCount || 0}/${p.usageLimit || '∞'}`, p.placement ?? 'banner'].join(','));
    const csv = [head.join(','), ...body].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'promotions.csv'; a.click();
    URL.revokeObjectURL(url);
  }
}