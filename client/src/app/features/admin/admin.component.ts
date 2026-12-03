import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { formatKina, formatDate } from '../../core/format';

interface AdminBusiness {
  id: string; name: string; plan: string; isActive: boolean;
  ownerName: string | null; ownerEmail: string | null; createdAt: string;
}
interface AdminUser { id: string; email: string; fullName: string | null; isPlatformAdmin: boolean; memberships: string }
interface SubPayment { id: string; businessName: string; amount: number; method: string; status: string; createdAt: string }
interface Overview {
  businessCount: number; activeCount: number; userCount: number; orderCount: number; pageViews: number;
  planBreakdown: { plan: string; count: number }[];
}

type Tab = 'overview' | 'businesses' | 'users' | 'subscriptions';

@Component({
  selector: 'kai-admin',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Admin Console</h1>
      <button class="btn btn-danger" (click)="clearData()">Clear tenant data</button>
    </div>
    <div class="tabs">
      <button class="tab" [class.active]="tab() === 'overview'" (click)="setTab('overview')">Overview</button>
      <button class="tab" [class.active]="tab() === 'businesses'" (click)="setTab('businesses')">Businesses</button>
      <button class="tab" [class.active]="tab() === 'users'" (click)="setTab('users')">Users</button>
      <button class="tab" [class.active]="tab() === 'subscriptions'" (click)="setTab('subscriptions')">Subscriptions</button>
    </div>

    <ng-container *ngIf="tab() === 'overview'">
      <div class="stats" *ngIf="overview() as o">
        <div class="kai-card stat"><div class="stat-label">Businesses</div><div class="stat-value">{{ o.businessCount }}</div></div>
        <div class="kai-card stat"><div class="stat-label">Active</div><div class="stat-value">{{ o.activeCount }}</div></div>
        <div class="kai-card stat"><div class="stat-label">Users</div><div class="stat-value">{{ o.userCount }}</div></div>
        <div class="kai-card stat"><div class="stat-label">Orders</div><div class="stat-value">{{ o.orderCount }}</div></div>
        <div class="kai-card stat"><div class="stat-label">Page Views</div><div class="stat-value">{{ o.pageViews }}</div></div>
      </div>
      <div class="kai-card" style="padding:16px" *ngIf="overview() as o">
        <h3>Plan breakdown</h3>
        <table class="table">
          <tbody><tr *ngFor="let p of o.planBreakdown"><td style="text-transform:capitalize">{{ p.plan }}</td><td>{{ p.count }}</td></tr></tbody>
        </table>
      </div>
    </ng-container>

    <div class="kai-card" style="padding:8px 16px" *ngIf="tab() === 'businesses'">
      <table class="table">
        <thead><tr><th>Business</th><th>Owner</th><th>Plan</th><th>Status</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let b of businesses()">
            <td>{{ b.name }}</td><td>{{ b.ownerEmail }}</td>
            <td style="text-transform:capitalize">{{ b.plan }}</td>
            <td><span class="badge" [class.active]="b.isActive">{{ b.isActive ? 'Active' : 'Inactive' }}</span></td>
            <td class="row">
              <button class="btn small" (click)="toggleBusiness(b)">{{ b.isActive ? 'Suspend' : 'Activate' }}</button>
              <button class="btn btn-ghost small" (click)="removeBusiness(b)">Delete</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="kai-card" style="padding:8px 16px" *ngIf="tab() === 'users'">
      <table class="table">
        <thead><tr><th>Name</th><th>Email</th><th>Admin</th><th>Memberships</th></tr></thead>
        <tbody>
          <tr *ngFor="let u of users()">
            <td>{{ u.fullName || '—' }}</td><td>{{ u.email }}</td>
            <td>{{ u.isPlatformAdmin ? 'Yes' : 'No' }}</td><td>{{ u.memberships }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="kai-card" style="padding:8px 16px" *ngIf="tab() === 'subscriptions'">
      <table class="table">
        <thead><tr><th>Business</th><th>Amount</th><th>Method</th><th>Status</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let p of subs()">
            <td>{{ p.businessName }}</td><td>{{ money(p.amount) }}</td><td>{{ p.method }}</td>
            <td><span class="badge">{{ p.status }}</span></td>
            <td class="row" *ngIf="p.status === 'pending'">
              <button class="btn small" (click)="reviewSub(p, 'approved')">Approve</button>
              <button class="btn btn-ghost small" (click)="reviewSub(p, 'rejected')">Reject</button>
            </td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="subs().length === 0">No subscription payments.</p>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .tabs { display:flex; gap:8px; margin-bottom:16px; }
    .tab { padding:8px 14px; border-radius:999px; border:1px solid var(--border); background:var(--surface); font-weight:500; }
    .tab.active { background: var(--primary); color:#fff; border-color: var(--primary); }
    .stats { display:grid; grid-template-columns: repeat(auto-fit, minmax(140px,1fr)); gap:16px; margin-bottom:16px; }
    .stat { padding:16px; }
    .stat-label { color: var(--muted); font-size:13px; }
    .stat-value { font-size:24px; font-weight:700; margin-top:6px; }
    .badge.active { background:#dcfce7; color:#15803d; }
    .small { padding:4px 8px; font-size:12px; }
  `],
})
export class AdminComponent implements OnInit {
  private api = inject(ApiService);
  tab = signal<Tab>('overview');
  overview = signal<Overview | null>(null);
  businesses = signal<AdminBusiness[]>([]);
  users = signal<AdminUser[]>([]);
  subs = signal<SubPayment[]>([]);
  money = formatKina;
  date = formatDate;

  ngOnInit(): void {
    this.loadOverview();
    this.api.get<AdminBusiness[]>('/api/admin/businesses').subscribe((b) => this.businesses.set(b));
    this.api.get<AdminUser[]>('/api/admin/users').subscribe((u) => this.users.set(u));
    this.api.get<SubPayment[]>('/api/admin/subscriptions').subscribe((s) => this.subs.set(s));
  }
  setTab(t: Tab): void { this.tab.set(t); }
  loadOverview(): void { this.api.get<Overview>('/api/admin/overview').subscribe((o) => this.overview.set(o)); }

  toggleBusiness(b: AdminBusiness): void {
    this.api.put(`/api/admin/businesses/${b.id}`, { isActive: !b.isActive }).subscribe({
      next: () => { this.api.get<AdminBusiness[]>('/api/admin/businesses').subscribe((x) => this.businesses.set(x)); this.loadOverview(); },
    });
  }
  removeBusiness(b: AdminBusiness): void {
    if (!confirm(`Delete ${b.name}? This removes its restaurants and data.`)) return;
    this.api.delete(`/api/admin/businesses/${b.id}`).subscribe({
      next: () => { this.api.get<AdminBusiness[]>('/api/admin/businesses').subscribe((x) => this.businesses.set(x)); this.loadOverview(); },
    });
  }
  reviewSub(p: SubPayment, status: string): void {
    this.api.put(`/api/admin/subscriptions/${p.id}`, { status }).subscribe({
      next: () => { this.api.get<SubPayment[]>('/api/admin/subscriptions').subscribe((s) => this.subs.set(s)); this.loadOverview(); },
    });
  }
  clearData(): void {
    if (!confirm('Clear ALL tenant data (keeps platform admins)?')) return;
    this.api.post('/api/admin/clear-data', {}).subscribe({ next: () => this.ngOnInit() });
  }
}