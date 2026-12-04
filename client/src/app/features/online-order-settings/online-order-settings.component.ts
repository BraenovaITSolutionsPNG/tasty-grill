import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Restaurant } from '../../core/models';
import { formatKina } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'kai-online-order-settings',
  standalone: true,
  imports: [NgIf, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Online Ordering</h1>
      <a class="btn btn-primary" [href]="orderUrl()" target="_blank">Open ordering page <kai-icon name="external-link"></kai-icon></a>
    </div>

    <p class="error" *ngIf="error()">{{ error() }}</p>

    <div class="kai-card" style="padding:16px; margin-bottom:16px">
      <div class="row spread">
        <div>
          <strong>Online ordering</strong>
          <div class="muted small">{{ form.onlineOrderingEnabled ? 'Enabled — customers can order online' : 'Disabled — ordering page is closed' }}</div>
        </div>
        <label class="switch"><input type="checkbox" [(ngModel)]="form.onlineOrderingEnabled" /> <span class="slider"></span></label>
      </div>
    </div>

    <div class="kai-card" style="padding:16px; margin-bottom:16px">
      <div class="row spread">
        <div>
          <strong>Store status</strong>
          <div class="muted small">{{ form.onlineOrderOpen ? 'Open — accepting online orders' : 'Closed — not accepting orders' }}</div>
        </div>
        <label class="switch"><input type="checkbox" [(ngModel)]="form.onlineOrderOpen" /> <span class="slider"></span></label>
      </div>
      <div class="grid2" style="margin-top:12px">
        <div><label>Minimum order (K)</label><input class="input" type="number" [(ngModel)]="form.onlineMinOrder" /></div>
        <div><label>Delivery fee (K)</label><input class="input" type="number" [(ngModel)]="form.onlineDeliveryFee" /></div>
      </div>
      <label>Business hours</label>
      <input class="input" [(ngModel)]="form.onlineBusinessHours" placeholder="e.g. Mon–Sun 9:00–21:00" />
    </div>

    <div class="kai-card" style="padding:16px; margin-bottom:16px">
      <h3 style="margin-top:0">Branding</h3>
      <div class="grid2">
        <div><label>Accent color</label><input class="input color" type="color" [(ngModel)]="form.accentColor" /></div>
        <div><label>Cover image</label>
          <div class="img-actions">
            <label class="btn btn-ghost file-btn">Upload<input type="file" accept="image/*" (change)="onFile($event)" hidden /></label>
            <button type="button" class="btn btn-ghost" *ngIf="form.coverImageUrl" (click)="form.coverImageUrl = ''">Remove</button>
          </div>
        </div>
      </div>
      <div class="img-preview" *ngIf="form.coverImageUrl; else noCover" [style.background-image]="'url(' + form.coverImageUrl + ')'"></div>
      <ng-template #noCover><div class="img-preview placeholder">No cover image</div></ng-template>
    </div>

    <div class="row">
      <button class="btn btn-primary" (click)="save()" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save settings' }}</button>
      <button class="btn" (click)="copyLink()"><kai-icon name="bills"></kai-icon> Copy link</button>
      <span class="link muted" *ngIf="orderUrl() !== '#'">{{ orderUrl() }}</span>
    </div>
    <p class="saved" *ngIf="saved()"><kai-icon name="check"></kai-icon> Saved</p>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
    .small { font-size: 12px; }
    .switch { position: relative; display: inline-block; width: 46px; height: 26px; }
    .switch input { opacity: 0; width: 0; height: 0; }
    .slider { position: absolute; inset: 0; background: var(--border); border-radius: 999px; transition: .2s; cursor: pointer; }
    .slider::before { content: ''; position: absolute; width: 20px; height: 20px; left: 3px; top: 3px; background: #fff; border-radius: 50%; transition: .2s; }
    .switch input:checked + .slider { background: var(--primary); }
    .switch input:checked + .slider::before { transform: translateX(20px); }
    .color { padding: 4px; height: 40px; }
    .img-actions { display: flex; gap: 10px; }
    .file-btn { cursor: pointer; }
    .img-preview { width: 100%; height: 140px; margin-top: 10px; border-radius: 12px; border: 1px solid var(--border); background-size: cover; background-repeat: no-repeat; background-position: center; background-color: var(--bg); display: grid; place-items: center; color: var(--muted); }
    .saved { color: var(--success); font-size: 13px; font-weight: 600; display: inline-flex; align-items: center; gap: 6px; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .link { word-break: break-all; font-size: 12px; }
    .btn-danger { background: var(--danger); color: #fff; border-color: var(--danger); }
  `],
})
export class OnlineOrderSettingsComponent implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  restaurantId = signal<string | null>(null);
  loading = signal(true);
  saving = signal(false);
  saved = signal(false);
  error = signal<string | null>(null);
  money = formatKina;

  form: { onlineOrderingEnabled: boolean; onlineOrderOpen: boolean; onlineMinOrder: number; onlineDeliveryFee: number; onlineBusinessHours: string; accentColor: string; coverImageUrl: string } = {
    onlineOrderingEnabled: false, onlineOrderOpen: true, onlineMinOrder: 0, onlineDeliveryFee: 0, onlineBusinessHours: '', accentColor: '#b91c1c', coverImageUrl: '',
  };

  ngOnInit(): void {
    this.restaurantId.set(this.auth.activeRestaurantId());
    this.api.get<Restaurant>('/api/online-order-settings').subscribe({
      next: (r) => {
        this.form = {
          onlineOrderingEnabled: r.onlineOrderingEnabled,
          onlineOrderOpen: r.onlineOrderOpen !== false,
          onlineMinOrder: r.onlineMinOrder ?? 0,
          onlineDeliveryFee: r.onlineDeliveryFee ?? 0,
          onlineBusinessHours: r.onlineBusinessHours ?? '',
          accentColor: r.accentColor ?? '#b91c1c',
          coverImageUrl: r.coverImageUrl ?? '',
        };
        this.loading.set(false);
      },
      error: (e) => { this.error.set(e?.error?.error ?? 'Failed'); this.loading.set(false); },
    });
  }

  orderUrl(): string { const id = this.restaurantId(); return id ? `/order/${id}` : '#'; }

  save(): void {
    this.saving.set(true);
    this.saved.set(false);
    this.api.put('/api/online-order-settings', this.form).subscribe({
      next: () => { this.saving.set(false); this.saved.set(true); },
      error: (e) => { this.saving.set(false); this.error.set(e?.error?.error ?? 'Failed'); },
    });
  }

  copyLink(): void {
    const url = `${window.location.origin}${this.orderUrl()}`;
    const task = navigator.clipboard?.writeText(url);
    task?.then(() => this.saved.set(true)).catch(() => undefined);
  }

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
        if (!ctx) { this.form.coverImageUrl = String(reader.result); return; }
        ctx.drawImage(img, 0, 0, width, height);
        this.form.coverImageUrl = canvas.toDataURL('image/jpeg', 0.82);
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