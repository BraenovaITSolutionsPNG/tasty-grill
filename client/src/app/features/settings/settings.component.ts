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
    <div style="max-width:640px">
      <h1 style="font-size:24px">Settings</h1>
      <div class="kai-card" style="padding:20px" *ngIf="loaded()">
        <label>Restaurant name</label>
        <input class="input" [(ngModel)]="form.name" />
        <label>Address</label>
        <input class="input" [(ngModel)]="form.address" />
        <label>Tax rate (%)</label>
        <input class="input" type="number" [(ngModel)]="form.taxRate" />
        <hr style="margin:18px 0; border:none; border-top:1px solid var(--border)" />
        <div class="row spread">
          <strong>Loyalty program</strong>
          <input type="checkbox" [ngModel]="form.loyaltyEnabled" (ngModelChange)="form.loyaltyEnabled = $event" />
        </div>
        <div class="row" style="margin-top:12px">
          <div style="flex:1"><label>Points per Kina</label><input class="input" type="number" [(ngModel)]="form.loyaltyPointsPerKina" /></div>
          <div style="flex:1"><label>Kina per point</label><input class="input" type="number" [(ngModel)]="form.loyaltyKinaPerPoint" /></div>
          <div style="flex:1"><label>Min points to redeem</label><input class="input" type="number" [(ngModel)]="form.loyaltyMinPointsRedeem" /></div>
        </div>
        <p class="saved" *ngIf="saved()">Saved <kai-icon name="check"></kai-icon></p>
        <button class="btn btn-primary" style="margin-top:16px" (click)="save()">Save settings</button>
      </div>
    </div>
  `,
  styles: [`h1 { margin-top: 0; } label { display:block; margin:12px 0 6px; font-weight:500; } .saved { color: var(--success); font-size: 13px; }`],
})
export class SettingsComponent implements OnInit {
  private api = inject(ApiService);
  loaded = signal(false);
  saved = signal(false);
  form: Partial<Restaurant> = {};

  ngOnInit(): void {
    this.api.get<Restaurant>('/api/restaurants/current').subscribe({
      next: (r) => { this.form = { ...r }; this.loaded.set(true); },
    });
  }
  save(): void {
    this.api.put('/api/restaurants/current', this.form).subscribe({
      next: () => { this.saved.set(true); setTimeout(() => this.saved.set(false), 2000); },
    });
  }
}