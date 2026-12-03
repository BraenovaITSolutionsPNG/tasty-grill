import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Business, Restaurant } from '../../core/models';

@Component({
  selector: 'kai-owner',
  standalone: true,
  imports: [NgIf, RouterLink],
  template: `
    <h1 style="font-size:24px">Owner Overview</h1>
    <div class="grid" style="grid-template-columns:1fr 1fr; gap:16px" *ngIf="business() as b">
      <div class="kai-card" style="padding:20px">
        <div class="muted">Business</div>
        <strong style="font-size:18px">{{ b.name }}</strong>
        <div class="muted" style="margin-top:8px">Plan: <span style="text-transform:capitalize">{{ b.plan }}</span></div>
        <div class="muted">Status: {{ b.isActive ? 'Active' : 'Pending activation' }}</div>
      </div>
      <div class="kai-card" style="padding:20px" *ngIf="restaurant() as r">
        <div class="muted">Restaurant</div>
        <strong style="font-size:18px">{{ r.name }}</strong>
        <div class="muted" style="margin-top:8px">{{ r.address || 'No address set' }}</div>
        <div class="muted">Currency: {{ r.currency }}</div>
      </div>
    </div>
    <div class="row" style="margin-top:16px">
      <a class="btn btn-primary" routerLink="/subscription">Manage subscription</a>
      <a class="btn" routerLink="/settings">Restaurant settings</a>
      <a class="btn" routerLink="/staff">Manage staff</a>
    </div>
  `,
  styles: [`h1 { margin-top: 0; }`],
})
export class OwnerComponent implements OnInit {
  private api = inject(ApiService);
  business = signal<Business | null>(null);
  restaurant = signal<Restaurant | null>(null);

  ngOnInit(): void {
    this.api.get<{ restaurant: Restaurant; business: Business }>('/api/restaurants/current').subscribe({
      next: (r) => { this.restaurant.set(r.restaurant); this.business.set(r.business); },
    });
  }
}