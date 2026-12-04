import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Restaurant } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'kai-settings',
  standalone: true,
  imports: [NgIf, FormsModule, IconComponent],
  template: `
    <div class="settings">
      <h1>Settings</h1>
      <p class="error" *ngIf="error()">{{ error() }}</p>

      <div class="kai-card section" *ngIf="loaded()">
        <h3>General</h3>
        <div class="grid2">
          <div><label>Restaurant name</label><input class="input" [(ngModel)]="form.name" /></div>
          <div><label>Legal business name</label><input class="input" [(ngModel)]="form.legalName" /></div>
          <div><label>Tax ID</label><input class="input" [(ngModel)]="form.taxId" /></div>
          <div><label>Currency</label><input class="input" [(ngModel)]="form.currency" disabled /></div>
          <div class="full"><label>Address</label><input class="input" [(ngModel)]="form.address" /></div>
          <div><label>Tax rate (%)</label><input class="input" type="number" [(ngModel)]="form.taxRate" /></div>
        </div>
      </div>

      <div class="kai-card section" *ngIf="loaded()">
        <h3>Branding</h3>
        <div class="grid2">
          <div><label>Accent color</label><input class="input color" type="color" [(ngModel)]="form.accentColor" /></div>
          <div><label>Logo</label>
            <div class="img-actions">
              <label class="btn btn-ghost file-btn">Upload<input type="file" accept="image/*" (change)="onFile($event, 'logoUrl')" hidden /></label>
              <button type="button" class="btn btn-ghost" *ngIf="form.logoUrl" (click)="form.logoUrl = ''">Remove</button>
            </div>
          </div>
        </div>
        <div class="logo-preview" *ngIf="form.logoUrl; else noLogo" [style.background-image]="'url(' + form.logoUrl + ')'"></div>
        <ng-template #noLogo><div class="logo-preview placeholder">No logo</div></ng-template>
        <label>Cover image</label>
        <div class="img-actions">
          <label class="btn btn-ghost file-btn">Upload<input type="file" accept="image/*" (change)="onFile($event, 'coverImageUrl')" hidden /></label>
          <button type="button" class="btn btn-ghost" *ngIf="form.coverImageUrl" (click)="form.coverImageUrl = ''">Remove</button>
        </div>
        <div class="img-preview" *ngIf="form.coverImageUrl; else noCover" [style.background-image]="'url(' + form.coverImageUrl + ')'"></div>
        <ng-template #noCover><div class="img-preview placeholder">No cover image</div></ng-template>
      </div>

      <div class="kai-card section" *ngIf="loaded()">
        <h3>Loyalty program</h3>
        <div class="row spread">
          <strong>Enable loyalty</strong>
          <input type="checkbox" [ngModel]="form.loyaltyEnabled" (ngModelChange)="form.loyaltyEnabled = $event" />
        </div>
        <div class="grid2" style="margin-top:12px">
          <div><label>Points per Kina</label><input class="input" type="number" [(ngModel)]="form.loyaltyPointsPerKina" /></div>
          <div><label>Kina per point</label><input class="input" type="number" [(ngModel)]="form.loyaltyKinaPerPoint" /></div>
          <div><label>Min points to redeem</label><input class="input" type="number" [(ngModel)]="form.loyaltyMinPointsRedeem" /></div>
        </div>
      </div>

      <div class="kai-card section" *ngIf="loaded()">
        <h3>Receipt</h3>
        <label>Header text</label><input class="input" [(ngModel)]="form.receiptHeader" placeholder="e.g. Tasty Grill" />
        <label>Footer text</label><input class="input" [(ngModel)]="form.receiptFooter" placeholder="e.g. Thank you!" />
      </div>

      <div class="row" *ngIf="loaded()">
        <button class="btn btn-primary" (click)="save()" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save settings' }}</button>
        <span class="saved" *ngIf="saved()"><kai-icon name="check"></kai-icon> Saved</span>
      </div>
    </div>
  `,
  styles: [`
    .settings { max-width: 760px; }
    h1 { margin-top: 0; font-size: 24px; }
    .section { padding: 20px; margin-bottom: 16px; }
    .section h3 { margin: 0 0 12px; font-size: 15px; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }
    .grid2 .full { grid-column: 1 / -1; }
    label { display: block; margin: 12px 0 6px; font-weight: 500; }
    .img-actions { display: flex; gap: 10px; }
    .file-btn { cursor: pointer; }
    .color { padding: 4px; height: 40px; }
    .logo-preview { width: 120px; height: 120px; margin-top: 12px; border-radius: 12px; border: 1px solid var(--border); background-size: contain; background-repeat: no-repeat; background-position: center; background-color: var(--bg); display: grid; place-items: center; color: var(--muted); }
    .img-preview { width: 100%; height: 140px; margin-top: 12px; border-radius: 12px; border: 1px solid var(--border); background-size: cover; background-repeat: no-repeat; background-position: center; background-color: var(--bg); display: grid; place-items: center; color: var(--muted); }
    .saved { color: var(--success); font-size: 13px; font-weight: 600; display: inline-flex; align-items: center; gap: 6px; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    @media (max-width: 640px) { .grid2 { grid-template-columns: 1fr; } }
  `],
})
export class SettingsComponent implements OnInit {
  private api = inject(ApiService);
  loaded = signal(false);
  saved = signal(false);
  saving = signal(false);
  error = signal<string | null>(null);
  form: Partial<Restaurant> = {};

  ngOnInit(): void {
    this.api.get<Restaurant>('/api/restaurants/current').subscribe({
      next: (r) => { this.form = { ...r }; this.loaded.set(true); },
      error: (e) => this.error.set(e?.error?.error ?? 'Failed'),
    });
  }

  save(): void {
    this.saving.set(true);
    this.error.set(null);
    this.api.put('/api/restaurants/current', this.form).subscribe({
      next: () => { this.saving.set(false); this.saved.set(true); setTimeout(() => this.saved.set(false), 2000); },
      error: (e) => { this.saving.set(false); this.error.set(e?.error?.error ?? 'Failed'); },
    });
  }

  onFile(evt: Event, field: 'logoUrl' | 'coverImageUrl'): void {
    const input = evt.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { this.error.set('Please select an image file'); return; }
    if (file.size > 8 * 1024 * 1024) { this.error.set('Image must be 8MB or smaller'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = field === 'coverImageUrl' ? 1920 : 1024;
        let width = img.width; let height = img.height;
        if (width > max || height > max) {
          if (width >= height) { height = Math.round((height * max) / width); width = max; }
          else { width = Math.round((width * max) / height); height = max; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) { this.form[field] = String(reader.result); return; }
        ctx.drawImage(img, 0, 0, width, height);
        this.form[field] = canvas.toDataURL('image/jpeg', 0.82);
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