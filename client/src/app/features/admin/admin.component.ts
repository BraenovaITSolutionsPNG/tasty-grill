import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor, TitleCasePipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { DialogService } from '../../shared/dialog.service';
import { downloadCsv } from '../../shared/csv';
import { IconComponent } from '../../shared/icon.component';

interface AdminRestaurant { id: string; name: string }
interface AdminBusiness {
  id: string; name: string; plan: string; billingCycle: string; isActive: boolean;
  ownerId: string; ownerName: string | null; ownerEmail: string | null;
  restaurants: AdminRestaurant[]; createdAt: string;
}
interface AdminUser {
  id: string; email: string; fullName: string | null; isPlatformAdmin: boolean;
  memberships: string; createdAt: string;
}
interface AdminMessage {
  id: string; name: string; email: string; subject: string; message: string;
  status: 'new' | 'read' | 'archived'; readAt: string | null; createdAt: string;
}
interface Overview {
  businessCount: number; activeCount: number; userCount: number; orderCount: number; pageViews: number;
  planBreakdown: { plan: string; count: number }[];
  signupsByDay: { date: string; count: number }[];
}

type Tab = 'overview' | 'businesses' | 'users' | 'messages' | 'owners';

const PLANS = ['starter', 'business', 'professional'];

@Component({
  selector: 'kai-admin',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, TitleCasePipe, DatePipe, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Admin Console</h1>
      <button class="btn btn-danger" (click)="clearData()">Clear tenant data</button>
    </div>

    <p class="error" *ngIf="error()">{{ error() }}</p>

    <div class="tabs">
      <button class="tab" [class.active]="tab() === 'overview'" (click)="setTab('overview')">Overview</button>
      <button class="tab" [class.active]="tab() === 'businesses'" (click)="setTab('businesses')">Businesses</button>
      <button class="tab" [class.active]="tab() === 'users'" (click)="setTab('users')">Users</button>
      <button class="tab" [class.active]="tab() === 'messages'" (click)="setTab('messages')">
        Messages <span class="count" *ngIf="newMessages() > 0">{{ newMessages() }}</span>
      </button>
      <button class="tab" [class.active]="tab() === 'owners'" (click)="setTab('owners')">
        <kai-icon name="owner"></kai-icon> Owners
      </button>
    </div>

    <ng-container *ngIf="tab() === 'overview'">
      <ng-container *ngIf="overview() as o">
      <div class="stats">
        <div class="kai-card stat"><div class="stat-label">Businesses</div><div class="stat-value">{{ o.businessCount }}</div></div>
        <div class="kai-card stat"><div class="stat-label">Active</div><div class="stat-value">{{ o.activeCount }}</div></div>
        <div class="kai-card stat"><div class="stat-label">Users</div><div class="stat-value">{{ o.userCount }}</div></div>
        <div class="kai-card stat"><div class="stat-label">Orders</div><div class="stat-value">{{ o.orderCount }}</div></div>
        <div class="kai-card stat"><div class="stat-label">Page Views</div><div class="stat-value">{{ o.pageViews }}</div></div>
      </div>

      <div class="overview-grid">
        <div class="kai-card" style="padding:16px" *ngIf="o.signupsByDay.length">
          <h3 style="margin-top:0">Signups — last 7 days</h3>
          <div class="bars">
            <div class="bar-col" *ngFor="let s of o.signupsByDay">
              <div class="bar-val">{{ s.count }}</div>
              <div class="bar" [style.height.%]="pct(s.count, maxSignup(o))"></div>
              <div class="bar-x">{{ s.date.slice(5) }}</div>
            </div>
          </div>
        </div>
      </div>
      </ng-container>
    </ng-container>

    <div class="kai-card" style="padding:8px 16px" *ngIf="tab() === 'businesses'">
      <div class="row" style="margin-bottom:8px">
        <input class="input search" placeholder="Search business or owner…" [(ngModel)]="bizSearch" />
        <button class="btn" (click)="exportBusinesses()" [disabled]="filteredBusinesses().length === 0">Export</button>
      </div>
      <table class="table">
        <thead><tr><th>Business</th><th>Owner</th><th>Plan</th><th>Restaurants</th><th>Status</th><th></th></tr></thead>
        <tbody>
          <ng-container *ngFor="let b of filteredBusinesses()">
            <tr>
              <td><button class="link" (click)="toggleExpand(b.id)">{{ b.name }}</button></td>
              <td>{{ b.ownerName || b.ownerEmail || '—' }}</td>
              <td>
                <select class="select plan-select" [ngModel]="b.plan" (ngModelChange)="setPlan(b, $event)">
                  <option *ngFor="let p of plans" [value]="p">{{ p | titlecase }}</option>
                </select>
              </td>
              <td>{{ b.restaurants.length }}</td>
              <td><span class="badge" [class.active]="b.isActive">{{ b.isActive ? 'Active' : 'Inactive' }}</span></td>
              <td class="row">
                <button class="btn small" (click)="toggleBusiness(b)">{{ b.isActive ? 'Suspend' : 'Activate' }}</button>
                <button class="btn btn-ghost small" (click)="removeBusiness(b)">Delete</button>
              </td>
            </tr>
            <tr *ngIf="expanded().has(b.id)">
              <td colspan="6">
                <div class="rest-list">
                  <span class="badge" *ngFor="let r of b.restaurants">{{ r.name }}</span>
                  <span class="muted small" *ngIf="b.restaurants.length === 0">No restaurants</span>
                </div>
              </td>
            </tr>
          </ng-container>
          <tr *ngIf="filteredBusinesses().length === 0"><td colspan="6" class="muted">No businesses yet.</td></tr>
        </tbody>
      </table>
    </div>

    <div class="kai-card" style="padding:8px 16px" *ngIf="tab() === 'users'">
      <div class="row" style="margin-bottom:8px">
        <input class="input search" placeholder="Search name or email…" [(ngModel)]="userSearch" />
        <button class="btn" (click)="exportUsers()" [disabled]="filteredUsers().length === 0">Export</button>
      </div>
      <table class="table">
        <thead><tr><th>Name</th><th>Email</th><th>Admin</th><th>Memberships</th><th>Joined</th></tr></thead>
        <tbody>
          <tr *ngFor="let u of filteredUsers()">
            <td>{{ u.fullName || '—' }}</td><td>{{ u.email }}</td>
            <td>{{ u.isPlatformAdmin ? 'Yes' : 'No' }}</td><td>{{ u.memberships }}</td>
            <td>{{ u.createdAt | date:'mediumDate' }}</td>
          </tr>
        </tbody>
      </table>

      <div class="create-admin">
        <h3 style="margin-bottom:8px">Create / promote platform admin</h3>
        <div class="row" style="flex-wrap:wrap; gap:8px">
          <input class="input" style="flex:1; min-width:180px" placeholder="Full name" [(ngModel)]="adminForm.fullName" />
          <input class="input" style="flex:1; min-width:180px" placeholder="Email" [(ngModel)]="adminForm.email" />
          <input class="input" style="flex:1; min-width:160px" type="password" placeholder="Password (8+ chars)" [(ngModel)]="adminForm.password" />
          <button class="btn btn-primary" [disabled]="creatingAdmin()" (click)="createAdmin()">
            {{ creatingAdmin() ? 'Creating…' : 'Create admin' }}
          </button>
        </div>
      </div>
    </div>

    <div class="kai-card" style="padding:8px 16px" *ngIf="tab() === 'messages'">
      <div class="msg" *ngFor="let m of messages()">
        <div class="row spread">
          <div>
            <strong>{{ m.subject }}</strong>
            <span class="badge" [class.active]="m.status === 'read'">{{ m.status }}</span>
          </div>
          <div class="row">
            <button class="btn small" *ngIf="m.status !== 'read'" (click)="setMessageStatus(m, 'read')">Mark read</button>
            <button class="btn btn-ghost small" (click)="removeMessage(m)">Delete</button>
          </div>
        </div>
        <div class="muted">{{ m.name }} ({{ m.email }}) · {{ m.createdAt | date:'medium' }}</div>
        <p class="msg-body">{{ m.message }}</p>
      </div>
      <p class="muted" *ngIf="messages().length === 0">No messages.</p>
    </div>

    <div class="kai-card" style="padding:8px 16px" *ngIf="tab() === 'owners'">
      <div class="row" style="margin-bottom:8px">
        <input class="input search" placeholder="Search owner…" [(ngModel)]="bizSearch" />
      </div>
      <table class="table">
        <thead><tr><th>Owner</th><th>Email</th><th>Businesses</th><th>Plan</th></tr></thead>
        <tbody>
          <tr *ngFor="let o of owners()">
            <td><kai-icon name="owner"></kai-icon> {{ o.name || '—' }}</td>
            <td>{{ o.email || '—' }}</td>
            <td>
              <span class="badge" *ngFor="let b of o.businesses">{{ b.name }}</span>
            </td>
            <td>
              <span class="badge" *ngFor="let b of o.businesses">{{ b.plan | titlecase }}</span>
            </td>
          </tr>
          <tr *ngIf="owners().length === 0"><td colspan="4" class="muted">No owners yet.</td></tr>
        </tbody>
      </table>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .tabs { display:flex; gap:8px; margin-bottom:16px; flex-wrap:wrap; }
    .tab { padding:8px 14px; border-radius:999px; border:1px solid var(--border); background:var(--surface); font-weight:500; display:inline-flex; align-items:center; gap:6px; }
    .tab.active { background: var(--primary); color:#fff; border-color: var(--primary); }
    .count { background: var(--danger); color:#fff; border-radius:999px; padding:0 6px; font-size:11px; font-weight:700; }
    .stats { display:grid; grid-template-columns: repeat(auto-fit, minmax(140px,1fr)); gap:16px; margin-bottom:16px; }
    .stat { padding:16px; }
    .stat-label { color: var(--muted); font-size:13px; }
    .stat-value { font-size:24px; font-weight:700; margin-top:6px; }
    .overview-grid { display:grid; grid-template-columns: repeat(auto-fit, minmax(260px,1fr)); gap:16px; }
    .badge.active { background:#dcfce7; color:#15803d; }
    .small { padding:4px 8px; font-size:12px; }
    .plan-select { padding:4px 8px; font-size:13px; min-width:120px; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; margin: 0 0 12px; }
    .create-admin { border-top:1px solid var(--border); margin-top:16px; padding-top:16px; }
    .msg { padding:12px 0; border-bottom:1px solid var(--border); }
    .msg:last-child { border-bottom:none; }
    .msg-body { margin:8px 0 0; white-space:pre-wrap; }
    .search { flex: 1; min-width: 160px; }
    .bars { display: flex; align-items: flex-end; gap: 8px; height: 160px; }
    .bar-col { flex: 1; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; height: 100%; }
    .bar { width: 100%; background: var(--primary); border-radius: 6px 6px 0 0; min-height: 2px; }
    .bar-val { font-size: 10px; color: var(--muted); margin-bottom: 2px; }
    .bar-x { font-size: 10px; color: var(--muted); margin-top: 6px; }
    .rest-list { display: flex; gap: 6px; flex-wrap: wrap; }
    .link { background: none; border: none; color: var(--primary); font-weight: 600; cursor: pointer; padding: 0; }
  `],
})
export class AdminComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  tab = signal<Tab>('overview');
  overview = signal<Overview | null>(null);
  businesses = signal<AdminBusiness[]>([]);
  users = signal<AdminUser[]>([]);
  messages = signal<AdminMessage[]>([]);
  error = signal<string | null>(null);
  creatingAdmin = signal(false);
  plans = PLANS;
  adminForm = { fullName: '', email: '', password: '' };
  bizSearch = signal('');
  userSearch = signal('');
  expanded = signal<Set<string>>(new Set());

  filteredBusinesses = computed(() => {
    const q = this.bizSearch().trim().toLowerCase();
    return this.businesses().filter((b) => !q || b.name.toLowerCase().includes(q) || (b.ownerEmail ?? '').toLowerCase().includes(q));
  });
  filteredUsers = computed(() => {
    const q = this.userSearch().trim().toLowerCase();
    return this.users().filter((u) => !q || (u.fullName ?? '').toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
  });

  owners = computed(() => {
    const map = new Map<string, { id: string; name: string | null; email: string | null; businesses: AdminBusiness[] }>();
    for (const b of this.businesses()) {
      const key = b.ownerId;
      if (!map.has(key)) map.set(key, { id: key, name: b.ownerName, email: b.ownerEmail, businesses: [] });
      map.get(key)!.businesses.push(b);
    }
    return Array.from(map.values());
  });

  toggleExpand(id: string): void {
    this.expanded.update((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }

  newMessages = () => this.messages().filter((m) => m.status === 'new').length;

  maxSignup(o: Overview): number { return Math.max(1, ...o.signupsByDay.map((s) => s.count)); }
  pct(v: number, max: number): number { return max > 0 ? Math.round((v / max) * 100) : 0; }

  exportBusinesses(): void {
    const head = ['Business', 'Owner', 'Email', 'Plan', 'Restaurants', 'Status'];
    const body = this.filteredBusinesses().map((b) => [b.name, b.ownerName ?? '', b.ownerEmail ?? '', b.plan, b.restaurants.length, b.isActive ? 'Active' : 'Inactive']);
    downloadCsv('businesses.csv', [head, ...body]);
  }
  exportUsers(): void {
    const head = ['Name', 'Email', 'Admin', 'Memberships', 'Joined'];
    const body = this.filteredUsers().map((u) => [u.fullName ?? '', u.email, u.isPlatformAdmin ? 'Yes' : 'No', u.memberships, u.createdAt]);
    downloadCsv('users.csv', [head, ...body]);
  }

  ngOnInit(): void {
    this.error.set(null);
    this.loadOverview();
    this.loadBusinesses();
    this.loadUsers();
    this.loadMessages();
  }

  setTab(t: Tab): void { this.tab.set(t); }

  private fail(err: unknown): void {
    const e = err as { error?: { error?: string } };
    this.error.set(e?.error?.error ?? 'Something went wrong. Please try again.');
  }

  loadOverview(): void {
    this.api.get<Overview>('/api/admin/overview').subscribe({ next: (o) => this.overview.set(o), error: (e) => this.fail(e) });
  }
  loadBusinesses(): void {
    this.api.get<AdminBusiness[]>('/api/admin/businesses').subscribe({ next: (b) => this.businesses.set(b), error: (e) => this.fail(e) });
  }
  loadUsers(): void {
    this.api.get<AdminUser[]>('/api/admin/users').subscribe({ next: (u) => this.users.set(u), error: (e) => this.fail(e) });
  }
  loadMessages(): void {
    this.api.get<AdminMessage[]>('/api/admin/messages').subscribe({ next: (m) => this.messages.set(m), error: (e) => this.fail(e) });
  }

  setPlan(b: AdminBusiness, plan: string): void {
    if (plan === b.plan) return;
    this.api.put(`/api/admin/businesses/${b.id}`, { plan }).subscribe({
      next: () => { this.businesses.update((list) => list.map((x) => (x.id === b.id ? { ...x, plan } : x))); this.loadOverview(); },
      error: (e) => this.fail(e),
    });
  }

  toggleBusiness(b: AdminBusiness): void {
    this.api.put(`/api/admin/businesses/${b.id}`, { isActive: !b.isActive }).subscribe({
      next: () => { this.loadBusinesses(); this.loadOverview(); },
      error: (e) => this.fail(e),
    });
  }
  async removeBusiness(b: AdminBusiness): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete business', message: `Delete ${b.name}? This removes its restaurants and data.`, danger: true }))) return;
    this.api.delete(`/api/admin/businesses/${b.id}`).subscribe({
      next: () => { this.loadBusinesses(); this.loadOverview(); },
      error: (e) => this.fail(e),
    });
  }

  createAdmin(): void {
    const { fullName, email, password } = this.adminForm;
    if (!email.trim() || password.length < 8) { this.error.set('Email and an 8+ character password are required.'); return; }
    this.creatingAdmin.set(true);
    this.error.set(null);
    this.api.post('/api/admin/create-admin', { fullName: fullName.trim() || 'Admin', email, password }).subscribe({
      next: () => {
        this.creatingAdmin.set(false);
        this.adminForm = { fullName: '', email: '', password: '' };
        this.loadUsers();
      },
      error: (e) => { this.creatingAdmin.set(false); this.fail(e); },
    });
  }

  setMessageStatus(m: AdminMessage, status: AdminMessage['status']): void {
    this.api.put(`/api/admin/messages/${m.id}`, { status }).subscribe({
      next: () => this.loadMessages(),
      error: (e) => this.fail(e),
    });
  }
  async removeMessage(m: AdminMessage): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete message', message: 'Delete this message?', danger: true }))) return;
    this.api.delete(`/api/admin/messages/${m.id}`).subscribe({
      next: () => this.loadMessages(),
      error: (e) => this.fail(e),
    });
  }

  async clearData(): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Clear tenant data', message: 'Clear ALL tenant data (keeps platform admins)?', danger: true, confirmText: 'Clear data' }))) return;
    this.api.post('/api/admin/clear-data', {}).subscribe({
      next: () => this.ngOnInit(),
      error: (e) => this.fail(e),
    });
  }
}