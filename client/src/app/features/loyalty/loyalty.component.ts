import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Customer } from '../../core/models';

@Component({
  selector: 'kai-loyalty',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Loyalty</h1>
    </div>
    <div class="kai-card" style="padding:16px; margin-bottom:16px">
      <div class="row">
        <input class="input" placeholder="Customer name" [(ngModel)]="name" />
        <input class="input" placeholder="Phone" [(ngModel)]="phone" style="max-width:160px" />
        <button class="btn btn-primary" (click)="add()">Add customer</button>
      </div>
    </div>
    <div class="kai-card" style="padding:8px 16px">
      <table class="table">
        <thead><tr><th>Name</th><th>Phone</th><th>Points</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let c of customers()">
            <td>{{ c.name }}</td><td>{{ c.phone || '—' }}</td><td>{{ c.loyaltyPoints }}</td>
            <td class="row">
              <button class="btn btn-ghost small" (click)="award(c)">+ Points</button>
              <button class="btn btn-ghost small" (click)="redeem(c)">Redeem</button>
            </td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="customers().length === 0">No customers yet.</p>
    </div>
  `,
  styles: [`h1 { font-size: 24px; } .small { padding: 4px 8px; font-size: 12px; }`],
})
export class LoyaltyComponent implements OnInit {
  private api = inject(ApiService);
  customers = signal<Customer[]>([]);
  name = '';
  phone = '';

  ngOnInit(): void { this.load(); }
  load(): void { this.api.get<Customer[]>('/api/loyalty/customers').subscribe((c) => this.customers.set(c)); }

  add(): void {
    if (!this.name.trim()) return;
    this.api.post('/api/loyalty/customers', { name: this.name, phone: this.phone }).subscribe({
      next: () => { this.name = ''; this.phone = ''; this.load(); },
    });
  }
  award(c: Customer): void {
    const p = prompt(`Award points to ${c.name}`, '10');
    if (!p) return;
    this.api.post('/api/loyalty/award', { customerId: c.id, points: Number(p) }).subscribe({ next: () => this.load() });
  }
  redeem(c: Customer): void {
    const p = prompt(`Redeem points from ${c.name}`, '100');
    if (!p) return;
    this.api.post('/api/loyalty/redeem', { customerId: c.id, points: Number(p) }).subscribe({
      next: () => this.load(),
      error: (e) => alert(e.error?.error ?? 'Redeem failed'),
    });
  }
}