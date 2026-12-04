import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { StaffMember, StaffRole } from '../../core/models';
import { formatDateTime } from '../../core/format';
import { DialogService } from '../../shared/dialog.service';
import { IconComponent } from '../../shared/icon.component';

const ROLE_LABELS: Record<StaffRole, string> = {
  owner: 'Owner', manager: 'Manager', cashier: 'Cashier', kitchen: 'Kitchen', waiter: 'Waiter',
};
const ROLES: StaffRole[] = ['manager', 'cashier', 'kitchen', 'waiter'];

@Component({
  selector: 'kai-staff',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Staff</h1>
      <div class="row">
        <input class="input search" placeholder="Search name or email…" [(ngModel)]="search" />
        <select class="select" [(ngModel)]="filterRole" style="max-width:140px">
          <option value="all">All roles</option>
          <option *ngFor="let r of roles" [value]="r">{{ label(r) }}</option>
        </select>
        <button class="btn" (click)="exportCsv()" [disabled]="filtered().length === 0"><kai-icon name="reports"></kai-icon></button>
        <button class="btn btn-primary" (click)="open()"><kai-icon name="staff"></kai-icon> Add staff</button>
      </div>
    </div>

    <div class="summary">
      <div class="kai-card sum"><div class="sum-label">Staff</div><div class="sum-value">{{ staff().length }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Active</div><div class="sum-value">{{ activeCount() }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Inactive</div><div class="sum-value">{{ staff().length - activeCount() }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Roles</div><div class="sum-value">{{ rolesInUse() }}</div></div>
    </div>

    <p class="error" *ngIf="error()">{{ error() }}</p>
    <div class="loading" *ngIf="loading()">Loading…</div>

    <div class="kai-card" style="padding:8px 16px" *ngIf="!loading()">
      <table class="table">
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last active</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let s of filtered()" [class.off]="!s.isActive">
            <td>{{ s.fullName || '—' }}</td>
            <td>{{ s.email }}</td>
            <td>
              <select class="select" *ngIf="s.role !== 'owner'" [ngModel]="s.role" (ngModelChange)="setRole(s, $event)" style="max-width:130px">
                <option *ngFor="let r of roles" [value]="r">{{ label(r) }}</option>
              </select>
              <span *ngIf="s.role === 'owner'">Owner</span>
            </td>
            <td><button class="switch" [class.on]="s.isActive" (click)="toggleActive(s)">{{ s.isActive ? 'Active' : 'Inactive' }}</button></td>
            <td>{{ s.lastActiveAt ? dt(s.lastActiveAt) : '—' }}</td>
            <td class="row">
              <button class="btn btn-ghost small" (click)="open(s)">Edit</button>
              <button class="btn btn-ghost small" *ngIf="s.role !== 'owner'" (click)="remove(s)">Remove</button>
            </td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="filtered().length === 0">No staff yet.</p>
    </div>

    <div class="overlay" *ngIf="openModal()" (click)="close()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <h3>{{ form.id ? 'Edit staff' : 'Add staff' }}</h3>
        <label>Full name</label><input class="input" [(ngModel)]="form.fullName" />
        <label>Email</label><input class="input" [(ngModel)]="form.email" />
        <label *ngIf="!form.id">Temporary password</label><input *ngIf="!form.id" class="input" type="password" [(ngModel)]="form.password" />
        <label>Role</label>
        <select class="select" [(ngModel)]="form.role" [disabled]="form.role === 'owner'">
          <option *ngFor="let r of roles" [value]="r">{{ label(r) }}</option>
        </select>
        <p class="error" *ngIf="error()">{{ error() }}</p>
        <div class="row" style="margin-top:14px; justify-content:flex-end">
          <button class="btn btn-ghost" (click)="close()">Cancel</button>
          <button class="btn btn-primary" (click)="save()">{{ form.id ? 'Save' : 'Add' }}</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .search { flex: 1; min-width: 160px; }
    .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; margin-bottom: 16px; }
    .sum { padding: 12px 14px; }
    .sum-label { color: var(--muted); font-size: 13px; }
    .sum-value { font-size: 22px; font-weight: 700; margin-top: 4px; }
    .switch { padding: 4px 10px; border-radius: 999px; border: 1px solid var(--border); background: var(--bg); font-size: 12px; font-weight: 600; cursor: pointer; }
    .switch.on { background: #dcfce7; color: #15803d; border-color: #86efac; }
    tr.off { opacity: .55; }
    .small { font-size: 12px; }
    .btn.small { padding: 4px 8px; }
    .row { gap: 6px; flex-wrap: wrap; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .loading { color: var(--muted); padding: 30px; text-align: center; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 420px; padding: 20px; }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
  `],
})
export class StaffComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  staff = signal<StaffMember[]>([]);
  search = signal('');
  filterRole = 'all';
  loading = signal(true);
  error = signal<string | null>(null);
  openModal = signal(false);
  roles = ROLES;
  dt = formatDateTime;

  form: { id?: string; fullName: string; email: string; password: string; role: StaffRole } = { fullName: '', email: '', password: '', role: 'cashier' };

  filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const r = this.filterRole;
    return this.staff().filter((s) => (r === 'all' || s.role === r) && (!q || (s.fullName ?? '').toLowerCase().includes(q) || (s.email ?? '').toLowerCase().includes(q)));
  });
  activeCount = computed(() => this.staff().filter((s) => s.isActive).length);
  rolesInUse = computed(() => new Set(this.staff().map((s) => s.role)).size);

  ngOnInit(): void { this.load(); }
  load(silent = false): void {
    if (!silent) this.loading.set(true);
    this.api.get<StaffMember[]>('/api/staff').subscribe({
      next: (s) => { this.staff.set(s); this.loading.set(false); },
      error: (e) => { this.error.set(e?.error?.error ?? 'Failed'); this.loading.set(false); },
    });
  }

  label(r: string): string { return ROLE_LABELS[r as StaffRole] ?? r; }

  open(s?: StaffMember): void {
    this.form = s ? { id: s.id, fullName: s.fullName ?? '', email: s.email ?? '', password: '', role: s.role } : { fullName: '', email: '', password: '', role: 'cashier' };
    this.error.set(null);
    this.openModal.set(true);
  }
  close(): void { this.openModal.set(false); }

  save(): void {
    const body: Record<string, unknown> = { fullName: this.form.fullName, email: this.form.email, role: this.form.role };
    if (!this.form.id) body['password'] = this.form.password;
    const req = this.form.id ? this.api.put(`/api/staff/${this.form.id}`, body) : this.api.post('/api/staff', body);
    req.subscribe({
      next: () => { this.close(); this.load(true); },
      error: (e) => this.error.set(e.error?.error ?? 'Failed'),
    });
  }

  setRole(s: StaffMember, role: StaffRole): void {
    this.api.put(`/api/staff/${s.id}`, { role }).subscribe({
      next: () => this.load(true),
      error: (e) => this.error.set(e?.error?.error ?? 'Failed'),
    });
  }
  toggleActive(s: StaffMember): void {
    if (String(s.userId) === 'self') return;
    this.api.put(`/api/staff/${s.id}`, { isActive: !s.isActive }).subscribe({
      next: () => this.load(true),
      error: (e) => this.error.set(e?.error?.error ?? 'Failed'),
    });
  }

  async remove(s: StaffMember): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Remove staff', message: `Remove ${s.fullName || s.email}?`, danger: true }))) return;
    this.api.delete(`/api/staff/${s.id}`).subscribe({
      next: () => this.load(true),
      error: (e) => this.error.set(e?.error?.error ?? 'Failed'),
    });
  }

  exportCsv(): void {
    const head = ['Name', 'Email', 'Role', 'Active', 'Last active'];
    const body = this.filtered().map((s) => [s.fullName ?? '', s.email ?? '', s.role, s.isActive ? 'Yes' : 'No', s.lastActiveAt ?? ''].join(','));
    const csv = [head.join(','), ...body].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'staff.csv'; a.click();
    URL.revokeObjectURL(url);
  }
}