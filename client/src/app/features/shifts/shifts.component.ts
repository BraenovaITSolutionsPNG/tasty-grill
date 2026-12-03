import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Shift, StaffMember } from '../../core/models';
import { formatDateTime } from '../../core/format';

@Component({
  selector: 'kai-shifts',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Shifts</h1>
      <div class="row">
        <select class="select" [(ngModel)]="staffId" style="max-width:200px">
          <option [ngValue]="''">Select staff…</option>
          <option *ngFor="let s of staff()" [ngValue]="s.userId">{{ s.fullName || s.email }}</option>
        </select>
        <button class="btn btn-primary" (click)="clockIn()">Clock in</button>
      </div>
    </div>
    <div class="kai-card" style="padding:8px 16px">
      <table class="table">
        <thead><tr><th>Staff</th><th>Clock in</th><th>Clock out</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let s of shifts()">
            <td>{{ staffName(s.staffId) }}</td>
            <td>{{ dt(s.clockIn) }}</td>
            <td>{{ s.clockOut ? dt(s.clockOut) : '—' }}</td>
            <td><button class="btn btn-ghost small" *ngIf="!s.clockOut" (click)="clockOut(s)">Clock out</button></td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="shifts().length === 0">No shifts recorded.</p>
    </div>
  `,
  styles: [`h1 { font-size: 24px; } .small { padding: 4px 8px; font-size: 12px; }`],
})
export class ShiftsComponent implements OnInit {
  private api = inject(ApiService);
  shifts = signal<Shift[]>([]);
  staff = signal<StaffMember[]>([]);
  staffId = '';
  dt = formatDateTime;

  ngOnInit(): void {
    this.load();
    this.api.get<StaffMember[]>('/api/staff').subscribe((s) => this.staff.set(s));
  }
  load(): void { this.api.get<Shift[]>('/api/shifts').subscribe((s) => this.shifts.set(s)); }

  staffName(id: string): string {
    return this.staff().find((s) => s.userId === id)?.fullName ?? '—';
  }
  clockIn(): void {
    if (!this.staffId) return;
    this.api.post('/api/shifts/clock-in', { staffId: this.staffId }).subscribe({
      next: () => { this.staffId = ''; this.load(); },
      error: () => this.load(),
    });
  }
  clockOut(s: Shift): void {
    this.api.post('/api/shifts/clock-out', { shiftId: s.id }).subscribe({ next: () => this.load() });
  }
}