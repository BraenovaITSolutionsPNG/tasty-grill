import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Restaurant } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'kai-online-order-settings',
  standalone: true,
  imports: [NgIf, FormsModule, IconComponent],
  template: `
    <div style="max-width:640px">
      <h1 style="font-size:24px">Online Ordering</h1>
      <div class="kai-card" style="padding:20px">
        <div class="row spread">
          <div>
            <strong>Enable online ordering</strong>
            <div class="muted">Let customers place takeaway orders from the digital menu.</div>
          </div>
          <input type="checkbox" [ngModel]="enabled()" (ngModelChange)="enabled.set($event)" />
        </div>
        <div class="row" style="margin-top:16px" *ngIf="restaurantId()">
          <a class="btn" [href]="orderUrl()" target="_blank">Open ordering page <kai-icon name="external-link"></kai-icon></a>
        </div>
        <p class="saved" *ngIf="saved()">Saved <kai-icon name="check"></kai-icon></p>
        <button class="btn btn-primary" style="margin-top:16px" (click)="save()">Save</button>
      </div>
    </div>
  `,
  styles: [`h1 { margin-top: 0; } .saved { color: var(--success); font-size: 13px; }`],
})
export class OnlineOrderSettingsComponent implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  enabled = signal(false);
  saved = signal(false);
  restaurantId = signal<string | null>(null);

  ngOnInit(): void {
    this.api.get<Restaurant>('/api/online-order-settings').subscribe({
      next: (r) => { this.enabled.set(r.onlineOrderingEnabled); this.restaurantId.set(r.id); },
    });
  }
  orderUrl(): string {
    const id = this.restaurantId();
    return id ? `/order/${id}` : '#';
  }
  save(): void {
    this.api.put('/api/online-order-settings', { onlineOrderingEnabled: this.enabled() }).subscribe({
      next: () => { this.saved.set(true); setTimeout(() => this.saved.set(false), 2000); },
    });
  }
}