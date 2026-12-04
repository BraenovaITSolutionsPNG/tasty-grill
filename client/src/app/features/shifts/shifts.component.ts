import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Shift, ShiftSchedule, StaffMember } from '../../core/models';
import { formatDateTime } from '../../core/format';
import { DialogService } from '../../shared/dialog.service';
import { IconComponent } from '../../shared/icon.component';

type Tab = 'log' | 'schedule';

@Component({
  selector: 'kai-shifts',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Shifts</h1>
      <div class="row">
        <select class="select" [(ngModel)]="staffId" style="max-width:200px">
          <option [ngValue]="''">Select staff…</option>
          <option *ngFor="let s of staff()" [ngValue]="s.userId">{{ s.fullName || s.email }}</option>
        </select>
        <button class="btn btn-primary" (click)="clockIn()" [disabled]="!staffId"><kai-icon name="shifts"></kai-icon> Clock in</button>
      </div>
    </div>

    <div class="tabs">
      <button class="tab" [class.active]="tab() === 'log'" (click)="setTab('log')">Shift log</button>
      <button class="tab" [class.active]="tab() === 'schedule'" (click)="setTab('schedule')">Schedule</button>
    </div>

    <div class="summary">
      <div class="kai-card sum"><div class="sum-label">On Shift</div><div class="sum-value">{{ onShift() }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Hours Today</div><div class="sum-value">{{ hoursToday() }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Shifts Logged</div><div class="sum-value">{{ shifts().length }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Scheduled</div><div class="sum-value">{{ schedules().length }}</div></div>
    </div>

    <p class="error" *ngIf="error()">{{ error() }}</p>
    <div class="loading" *ngIf="loading()">Loading…</div>

    <ng-container *ngIf="!loading()">
      <div class="kai-card" style="padding:8px 16px" *ngIf="tab() === 'log'">
        <table class="table">
          <thead><tr><th>Staff</th><th>Role</th><th>Clock in</th><th>Clock out</th><th class="amount">Hours</th><th></th></tr></thead>
          <tbody>
            <tr *ngFor="let s of shifts()" [class.active]="!s.clockOut">
              <td>{{ s.staffName || staffName(s.staffId) }}</td>
              <td>{{ s.staffRole || '—' }}</td>
              <td>{{ dt(s.clockIn) }}</td>
              <td>{{ s.clockOut ? dt(s.clockOut) : 'On shift' }}</td>
              <td class="amount">{{ hours(s) }}</td>
              <td class="row">
                <button class="btn small" *ngIf="!s.clockOut" (click)="clockOut(s)">Clock out</button>
                <button class="btn btn-ghost small" (click)="removeShift(s)">Del</button>
              </td>
            </tr>
          </tbody>
        </table>
        <p class="muted" *ngIf="shifts().length === 0">No shifts recorded.</p>
      </div>

      <div class="kai-card" style="padding:16px" *ngIf="tab() === 'schedule'">
        <div class="row" style="margin-bottom:12px">
          <input class="input" type="date" [(ngModel)]="schedDate" style="max-width:160px" />
          <input class="input" type="time" [(ngModel)]="schedStart" style="max-width:120px" />
          <input class="input" type="time" [(ngModel)]="schedEnd" style="max-width:120px" />
          <select class="select" [(ngModel)]="schedStaff" style="max-width:200px">
            <option [ngValue]="''">Select staff…</option>
            <option *ngFor="let s of staff()" [ngValue]="s.userId">{{ s.fullName || s.email }}</option>
          </select>
          <button class="btn btn-primary" (click)="addSchedule()" [disabled]="!schedStaff || !schedDate || !schedStart || !schedEnd">Add</button>
        </div>
        <table class="table">
          <thead><tr><th>Date</th><th>Staff</th><th>Start</th><th>End</th><th>Notes</th><th></th></tr></thead>
          <tbody>
            <tr *ngFor="let s of schedules()">
              <td>{{ s.scheduleDate }}</td>
              <td>{{ s.staffName || staffName(s.staffId) }}</td>
              <td>{{ s.startTime }}</td>
              <td>{{ s.endTime }}</td>
              <td>{{ s.notes || '—' }}</td>
              <td><button class="btn btn-ghost small" (click)="removeSchedule(s)">Del</button></td>
            </tr>
          </tbody>
        </table>
        <p class="muted" *ngIf="schedules().length === 0">No scheduled shifts.</p>
      </div>
    </ng-container>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
    .tab { padding: 8px 16px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-weight: 600; color: var(--text); cursor: pointer; }
    .tab.active { background: var(--primary); color: #fff; border-color: var(--primary); box-shadow: 0 4px 12px rgba(185,28,28,.25); }
    .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; margin-bottom: 16px; }
    .sum { padding: 12px 14px; }
    .sum-label { color: var(--muted); font-size: 13px; }
    .sum-value { font-size: 22px; font-weight: 700; margin-top: 4px; }
    .table .amount { text-align: right; white-space: nowrap; }
    tr.active { background: #f0fdf4; }
    .row { gap: 6px; flex-wrap: wrap; }
    .small { font-size: 12px; }
    .btn.small { padding: 4px 8px; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .loading { color: var(--muted); padding: 30px; text-align: center; }
  `],
})
export class ShiftsComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  shifts = signal<Shift[]>([]);
  schedules = signal<ShiftSchedule[]>([]);
  staff = signal<StaffMember[]>([]);
  tab = signal<Tab>('log');
  staffId = '';
  schedStaff = '';
  schedDate = '';
  schedStart = '';
  schedEnd = '';
  loading = signal(true);
  error = signal<string | null>(null);
  dt = formatDateTime;
  private now = Date.now();

  onShift = computed(() => this.shifts().filter((s) => !s.clockOut).length);
  hoursToday = computed(() => {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    return Math.round(this.shifts().filter((s) => new Date(s.clockIn) >= start).reduce((sum, s) => sum + this.hours(s), 0) * 10) / 10;
  });

  ngOnInit(): void { this.load(); this.api.get<StaffMember[]>('/api/staff').subscribe((s) => this.staff.set(s)); }

  load(silent = false): void {
    if (!silent) this.loading.set(true);
    this.error.set(null);
    this.api.get<Shift[]>('/api/shifts').subscribe({ next: (s) => { this.shifts.set(s); this.loading.set(false); }, error: (e) => { this.error.set(e?.error?.error ?? 'Failed'); this.loading.set(false); } });
    this.api.get<ShiftSchedule[]>('/api/shifts/schedules').subscribe({ next: (s) => this.schedules.set(s), error: () => undefined });
  }

  setTab(t: Tab): void { this.tab.set(t); }
  staffName(id: string): string { return this.staff().find((s) => s.userId === id)?.fullName ?? '—'; }
  hours(s: Shift): number {
    const end = s.clockOut ? new Date(s.clockOut).getTime() : this.now;
    return Math.max(0, Math.round(((end - new Date(s.clockIn).getTime()) / 3600000) * 10) / 10);
  }

  clockIn(): void {
    if (!this.staffId) return;
    this.api.post('/api/shifts/clock-in', { staffId: this.staffId }).subscribe({
      next: () => { this.staffId = ''; this.load(true); },
      error: (e) => this.error.set(e?.error?.error ?? 'Failed'),
    });
  }
  clockOut(s: Shift): void {
    this.api.post('/api/shifts/clock-out', { shiftId: s.id }).subscribe({ next: () => this.load(true), error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }

  addSchedule(): void {
    if (!this.schedStaff || !this.schedDate || !this.schedStart || !this.schedEnd) return;
    this.api.post('/api/shifts/schedules', {
      staffId: this.schedStaff, scheduleDate: this.schedDate, startTime: this.schedStart, endTime: this.schedEnd,
    }).subscribe({ next: () => { this.schedStaff = ''; this.schedDate = ''; this.schedStart = ''; this.schedEnd = ''; this.load(true); }, error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }

  async removeShift(s: Shift): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete shift', message: 'Delete this shift record?', danger: true }))) return;
    this.api.delete(`/api/shifts/${s.id}`).subscribe({ next: () => this.load(true) });
  }
  async removeSchedule(s: ShiftSchedule): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete scheduled shift', message: 'Delete this scheduled shift?', danger: true }))) return;
    this.api.delete(`/api/shifts/schedules/${s.id}`).subscribe({ next: () => this.load(true) });
  }
}