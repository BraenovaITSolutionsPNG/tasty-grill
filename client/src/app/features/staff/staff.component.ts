import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { StaffMember, StaffRole } from '../../core/models';
import { DialogService } from '../../shared/dialog.service';

const ROLE_LABELS: Record<StaffRole, string> = {
  owner: 'Owner', manager: 'Manager', cashier: 'Cashier', kitchen: 'Kitchen', waiter: 'Waiter',
};

@Component({
  selector: 'kai-staff',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Staff</h1>
      <button class="btn btn-primary" (click)="open()">+ Add staff</button>
    </div>
    <div class="kai-card" style="padding:8px 16px">
      <table class="table">
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Active</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let s of staff()">
            <td>{{ s.fullName || '—' }}</td>
            <td>{{ s.email }}</td>
            <td>
              <select class="select" *ngIf="s.role !== 'owner'" [ngModel]="s.role" (ngModelChange)="setRole(s, $event)" style="max-width:140px">
                <option value="manager">Manager</option><option value="cashier">Cashier</option>
                <option value="kitchen">Kitchen</option><option value="waiter">Waiter</option>
              </select>
              <span *ngIf="s.role === 'owner'">Owner</span>
            </td>
            <td>{{ s.isActive ? 'Yes' : 'No' }}</td>
            <td><button class="btn btn-ghost small" *ngIf="s.role !== 'owner'" (click)="remove(s)">Remove</button></td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="staff().length === 0">No staff yet.</p>
    </div>

    <div class="overlay" *ngIf="openModal()" (click)="close()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <h3>Add staff member</h3>
        <label>Full name</label><input class="input" [(ngModel)]="form.fullName" />
        <label>Email</label><input class="input" [(ngModel)]="form.email" />
        <label>Temporary password</label><input class="input" type="password" [(ngModel)]="form.password" />
        <label>Role</label>
        <select class="select" [(ngModel)]="form.role">
          <option value="cashier">Cashier</option><option value="manager">Manager</option>
          <option value="kitchen">Kitchen</option><option value="waiter">Waiter</option>
        </select>
        <p class="error" *ngIf="error()">{{ error() }}</p>
        <div class="row" style="margin-top:14px; justify-content:flex-end">
          <button class="btn btn-ghost" (click)="close()">Cancel</button>
          <button class="btn btn-primary" (click)="save()">Add</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 400px; padding: 20px; }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .small { padding: 4px 8px; font-size: 12px; }
  `],
})
export class StaffComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  staff = signal<StaffMember[]>([]);
  openModal = signal(false);
  error = signal<string | null>(null);
  form = { fullName: '', email: '', password: '', role: 'cashier' };

  ngOnInit(): void { this.load(); }
  load(): void { this.api.get<StaffMember[]>('/api/staff').subscribe((s) => this.staff.set(s)); }
  open(): void { this.form = { fullName: '', email: '', password: '', role: 'cashier' }; this.error.set(null); this.openModal.set(true); }
  close(): void { this.openModal.set(false); }

  save(): void {
    this.api.post('/api/staff', this.form).subscribe({
      next: () => { this.close(); this.load(); },
      error: (e) => this.error.set(e.error?.error ?? 'Failed'),
    });
  }
  setRole(s: StaffMember, role: StaffRole): void {
    this.api.put(`/api/staff/${s.id}`, { role }).subscribe({ next: () => this.load() });
  }
  async remove(s: StaffMember): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Remove staff', message: `Remove ${s.fullName || s.email}?`, danger: true }))) return;
    this.api.delete(`/api/staff/${s.id}`).subscribe({ next: () => this.load() });
  }
}