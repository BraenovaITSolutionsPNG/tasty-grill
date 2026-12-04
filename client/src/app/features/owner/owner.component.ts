import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Business, Restaurant } from '../../core/models';
import { formatKina } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';

interface Overview {
  business: Business;
  restaurant: Restaurant;
  plan: string;
  billingCycle: 'monthly' | 'annual';
  periodEnd: string | null;
  daysRemaining: number | null;
}
interface Dash {
  todaySales: number;
  ordersToday: number;
}

@Component({
  selector: 'kai-owner',
  standalone: true,
  imports: [NgIf, FormsModule, RouterLink, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Owner Overview</h1>
      <div class="row">
        <a class="btn" routerLink="/settings"><kai-icon name="settings"></kai-icon> Settings</a>
        <a class="btn" routerLink="/staff"><kai-icon name="staff"></kai-icon> Staff</a>
        <a class="btn" routerLink="/reports"><kai-icon name="reports"></kai-icon> Reports</a>
      </div>
    </div>

    <p class="error" *ngIf="error()">{{ error() }}</p>

    <div class="stats" *ngIf="overview() as o">
      <div class="kai-card stat"><div class="stat-label">Today's Sales</div><div class="stat-value">{{ money(dash()?.todaySales ?? 0) }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Orders Today</div><div class="stat-value">{{ dash()?.ordersToday ?? 0 }}</div></div>
      <div class="kai-card stat"><div class="stat-label">Status</div><div class="stat-value small">{{ o.business.isActive ? 'Active' : 'Inactive' }}</div></div>
    </div>

    <div class="grid2" *ngIf="overview() as o">
      <div class="kai-card section">
        <h3>Business</h3>
        <label>Business name</label>
        <input class="input" [(ngModel)]="bizName" />
        <button class="btn btn-primary" style="margin-top:14px" (click)="saveBusiness()" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save name' }}</button>
      </div>

      <div class="kai-card section">
        <h3>Restaurant</h3>
        <div class="rest-head">
          <div class="rest-logo" *ngIf="o.restaurant.logoUrl; else noLogo" [style.background-image]="'url(' + o.restaurant.logoUrl + ')'"></div>
          <ng-template #noLogo><div class="rest-logo placeholder"><kai-icon name="owner"></kai-icon></div></ng-template>
          <div>
            <strong style="font-size:16px">{{ o.restaurant.name }}</strong>
            <div class="muted small">{{ o.restaurant.address || 'No address set' }}</div>
            <div class="muted small">Currency: {{ o.restaurant.currency }} · Tax: {{ o.restaurant.taxRate }}%</div>
          </div>
        </div>

        <div class="brand-row">
          <div class="brand-item">
            <label>Logo</label>
            <div class="brand-preview" *ngIf="logoDraft; else noLogoDraft" [style.background-image]="'url(' + logoDraft + ')'"></div>
            <ng-template #noLogoDraft><div class="brand-preview placeholder">No logo</div></ng-template>
            <div class="img-actions">
              <label class="btn btn-ghost file-btn small">Upload<input type="file" accept="image/*" (change)="onFile($event, 'logo')" hidden /></label>
              <button type="button" class="btn btn-ghost small" *ngIf="logoDraft" (click)="logoDraft = ''">Remove</button>
            </div>
          </div>
          <div class="brand-item">
            <label>Favicon</label>
            <div class="brand-preview fav" *ngIf="faviconDraft; else noFav" [style.background-image]="'url(' + faviconDraft + ')'"></div>
            <ng-template #noFav><div class="brand-preview placeholder">No icon</div></ng-template>
            <div class="img-actions">
              <label class="btn btn-ghost file-btn small">Upload<input type="file" accept="image/*" (change)="onFile($event, 'favicon')" hidden /></label>
              <button type="button" class="btn btn-ghost small" *ngIf="faviconDraft" (click)="faviconDraft = ''">Remove</button>
            </div>
          </div>
        </div>
        <div class="row" style="margin-top:12px">
          <button class="btn" (click)="saveBranding()" [disabled]="savingBrand()">Save branding</button>
          <a class="btn" routerLink="/settings">More settings</a>
        </div>
      </div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 16px; margin-bottom: 16px; }
    .stat { padding: 16px; }
    .stat-label { color: var(--muted); font-size: 13px; }
    .stat-value { font-size: 22px; font-weight: 700; margin-top: 6px; }
    .stat-value.small { font-size: 15px; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    @media (max-width: 820px) { .grid2 { grid-template-columns: 1fr; } }
    .section { padding: 20px; }
    .section h3 { margin: 0 0 12px; font-size: 15px; }
    label { display: block; margin: 12px 0 6px; font-weight: 500; }
    .rest-head { display: flex; gap: 14px; align-items: center; }
    .info-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--border); }
    .info-row span { color: var(--muted); }
    .rest-logo { width: 64px; height: 64px; border-radius: 14px; background-size: contain; background-repeat: no-repeat; background-position: center; background-color: var(--bg); display: grid; place-items: center; color: var(--muted); flex: 0 0 auto; }
    .brand-row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 16px; }
    .brand-item { display: flex; flex-direction: column; }
    .brand-preview { width: 100%; height: 90px; border-radius: 12px; border: 1px solid var(--border); background-size: contain; background-repeat: no-repeat; background-position: center; background-color: var(--bg); display: grid; place-items: center; color: var(--muted); margin: 6px 0; }
    .brand-preview.fav { height: 90px; background-size: 40px; }
    .file-btn { cursor: pointer; }
    .small { padding: 4px 8px; font-size: 12px; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .small { font-size: 12px; }
  `],
})
export class OwnerComponent implements OnInit {
  private api = inject(ApiService);
  overview = signal<Overview | null>(null);
  dash = signal<Dash | null>(null);
  error = signal<string | null>(null);
  saving = signal(false);
  bizName = '';
  logoDraft = '';
  faviconDraft = '';
  savingBrand = signal(false);
  money = formatKina;

  ngOnInit(): void {
    this.api.get<Overview>('/api/owner/overview').subscribe({
      next: (o) => {
        this.overview.set(o);
        this.bizName = o.business.name;
        this.logoDraft = o.restaurant.logoUrl ?? '';
        this.faviconDraft = o.restaurant.faviconUrl ?? '';
      },
      error: (e) => this.error.set(e?.error?.error ?? 'Failed'),
    });
    this.api.get<Dash>('/api/dashboard').subscribe({ next: (d) => this.dash.set(d), error: () => undefined });
  }

  saveBusiness(): void {
    this.saving.set(true);
    this.error.set(null);
    this.api.put('/api/owner/business', { name: this.bizName }).subscribe({
      next: () => { this.saving.set(false); this.api.get<Overview>('/api/owner/overview').subscribe({ next: (o) => this.overview.set(o) }); },
      error: (e) => { this.saving.set(false); this.error.set(e?.error?.error ?? 'Failed'); },
    });
  }

  saveBranding(): void {
    this.savingBrand.set(true);
    this.error.set(null);
    this.api.put('/api/restaurants/current', { logoUrl: this.logoDraft || null, faviconUrl: this.faviconDraft || null }).subscribe({
      next: () => {
        this.savingBrand.set(false);
        this.applyFavicon(this.faviconDraft);
        this.api.get<Overview>('/api/owner/overview').subscribe({ next: (o) => this.overview.set(o) });
      },
      error: (e) => { this.savingBrand.set(false); this.error.set(e?.error?.error ?? 'Failed'); },
    });
  }

  private applyFavicon(url: string): void {
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
    link.href = url || '/favicon.ico';
  }

  onFile(evt: Event, target: 'logo' | 'favicon'): void {
    const input = evt.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { this.error.set('Please select an image file'); return; }
    if (file.size > 8 * 1024 * 1024) { this.error.set('Image must be 8MB or smaller'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = target === 'favicon' ? 256 : 1024;
        let width = img.width; let height = img.height;
        if (width > max || height > max) {
          if (width >= height) { height = Math.round((height * max) / width); width = max; }
          else { width = Math.round((width * max) / height); height = max; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        const data = ctx ? (ctx.drawImage(img, 0, 0, width, height), canvas.toDataURL('image/png')) : String(reader.result);
        if (target === 'logo') this.logoDraft = data; else this.faviconDraft = data;
        this.error.set(null);
      };
      img.onerror = () => this.error.set('Could not read that image');
      img.src = String(reader.result);
    };
    reader.onerror = () => this.error.set('Could not read that file');
    reader.readAsDataURL(file);
    input.value = '';
  }
}