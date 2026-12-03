import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ApiService } from '../../core/api.service';
import { Business } from '../../core/models';
import { formatKina, formatDate } from '../../core/format';

interface SubPayment {
  id: string;
  amount: number;
  method: string;
  bank: string | null;
  reference: string | null;
  status: string;
  createdAt: string;
}

const PLAN_PRICES: Record<string, { monthly: number; annual: number }> = {
  starter: { monthly: 500, annual: 5000 },
  business: { monthly: 1500, annual: 15000 },
  professional: { monthly: 2500, annual: 25000 },
};

const METHODS = [
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'online_bank_transfer', label: 'Online Bank Transfer' },
  { value: 'mobile_banking', label: 'Mobile Banking' },
  { value: 'eftpos', label: 'EFTPOS' },
  { value: 'cash', label: 'Cash' },
  { value: 'other', label: 'Other' },
];
const BANKS = ['bsp', 'kina_bank', 'anz', 'westpac', 'other'];

@Component({
  selector: 'kai-subscription',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule],
  template: `
    <div style="max-width:720px">
      <h1 style="font-size:24px">Subscription</h1>
      <div class="kai-card" style="padding:20px; margin-bottom:16px" *ngIf="business() as b">
        <div class="row spread">
          <div>
            <div class="muted">Current plan</div>
            <strong style="font-size:20px; text-transform:capitalize">{{ b.plan }}</strong>
          </div>
          <span class="badge" [class.active]="b.isActive" [class.pending]="!b.isActive">
            {{ b.isActive ? 'Active' : 'Pending activation' }}
          </span>
        </div>
        <div class="muted" style="margin-top:8px" *ngIf="b.currentPeriodEnd">
          Renews / valid until {{ date(b.currentPeriodEnd) }}
        </div>
        <div class="muted" *ngIf="!b.isActive">
          Submit a payment below. An admin will approve it to unlock your dashboard.
        </div>
      </div>

      <div class="kai-card" style="padding:20px">
        <h3 style="margin-top:0">Submit a payment</h3>
        <div class="row">
          <div style="flex:1">
            <label>Plan</label>
            <select class="select" [(ngModel)]="plan">
              <option value="starter">Starter</option>
              <option value="business">Business</option>
              <option value="professional">Professional</option>
            </select>
          </div>
          <div style="flex:1">
            <label>Billing</label>
            <select class="select" [(ngModel)]="cycle">
              <option value="monthly">Monthly</option>
              <option value="annual">Annual</option>
            </select>
          </div>
        </div>
        <div class="amount">{{ money(price()) }}</div>
        <label>Payment method</label>
        <select class="select" [(ngModel)]="method">
          <option *ngFor="let m of methods" [value]="m.value">{{ m.label }}</option>
        </select>
        <div *ngIf="isTransfer()">
          <label>Bank</label>
          <select class="select" [(ngModel)]="bank">
            <option *ngFor="let b of banks" [value]="b">{{ b }}</option>
          </select>
        </div>
        <label>Reference / deposit number</label>
        <input class="input" [(ngModel)]="reference" />
        <label>Proof of payment (screenshot / receipt)</label>
        <input class="input" type="file" accept="image/*" (change)="onFile($event)" />
        <p class="muted" *ngIf="proofUrl()">Attached ✓</p>
        <p class="error" *ngIf="error()">{{ error() }}</p>
        <button class="btn btn-primary" style="margin-top:14px" (click)="submit()">Submit for approval</button>
        <p class="saved" *ngIf="saved()">Submitted ✓</p>
      </div>

      <div class="kai-card" style="padding:8px 16px; margin-top:16px" *ngIf="payments().length">
        <h3>Payment history</h3>
        <table class="table">
          <thead><tr><th>Date</th><th>Method</th><th>Amount</th><th>Status</th></tr></thead>
          <tbody>
            <tr *ngFor="let p of payments()">
              <td>{{ date(p.createdAt) }}</td><td>{{ p.method }}</td><td>{{ money(p.amount) }}</td>
              <td><span class="badge">{{ p.status }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [`
    h1 { margin-top: 0; }
    label { display:block; margin:12px 0 6px; font-weight:500; }
    .amount { font-size: 24px; font-weight: 700; color: var(--primary); margin: 12px 0; }
    .badge.active { background: #dcfce7; color: #15803d; }
    .badge.pending { background: #fef3c7; color: #b45309; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .saved { color: var(--success); font-size: 13px; }
  `],
})
export class SubscriptionComponent implements OnInit {
  private api = inject(ApiService);
  private http = inject(HttpClient);
  business = signal<Business | null>(null);
  payments = signal<SubPayment[]>([]);
  plan = 'starter';
  cycle = 'monthly';
  method = 'bank_transfer';
  bank = 'bsp';
  reference = '';
  proofUrl = signal<string | null>(null);
  error = signal<string | null>(null);
  saved = signal(false);
  methods = METHODS;
  banks = BANKS;
  money = formatKina;
  date = formatDate;

  onFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    this.http.post<{ url: string }>('/api/upload', fd).subscribe({
      next: (r) => this.proofUrl.set(r.url),
      error: (e) => this.error.set(e.error?.error ?? 'Upload failed'),
    });
  }

  ngOnInit(): void { this.load(); }
  load(): void {
    this.api.get<{ business: Business; payments: SubPayment[] }>('/api/subscriptions/me').subscribe({
      next: (r) => { this.business.set(r.business); this.plan = r.business.plan; this.cycle = r.business.billingCycle; this.payments.set(r.payments); },
    });
  }
  price(): number {
    const p = PLAN_PRICES[this.plan as keyof typeof PLAN_PRICES] ?? PLAN_PRICES['starter'];
    return p[this.cycle as 'monthly' | 'annual'];
  }
  isTransfer(): boolean {
    return ['bank_transfer', 'online_bank_transfer', 'mobile_banking'].includes(this.method);
  }
  submit(): void {
    this.error.set(null);
    this.api.post('/api/subscriptions/me/payments', {
      amount: this.price(), method: this.method,
      bank: this.isTransfer() ? this.bank : null, reference: this.reference,
      proofUrl: this.proofUrl(),
    }).subscribe({
      next: () => { this.saved.set(true); this.reference = ''; this.proofUrl.set(null); this.load(); setTimeout(() => this.saved.set(false), 2500); },
      error: (e) => this.error.set(e.error?.error ?? 'Failed'),
    });
  }
}