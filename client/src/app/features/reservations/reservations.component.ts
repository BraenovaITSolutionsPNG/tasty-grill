import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Reservation } from '../../core/models';
import { todayKey } from '../../core/format';
import { DialogService } from '../../shared/dialog.service';

@Component({
  selector: 'kai-reservations',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Reservations</h1>
      <div class="row">
        <input class="input" type="date" [(ngModel)]="date" (change)="load()" />
        <button class="btn btn-primary" (click)="open()">+ New</button>
      </div>
    </div>
    <div class="kai-card" style="padding:8px 16px">
      <table class="table">
        <thead><tr><th>Date</th><th>Time</th><th>Customer</th><th>Party</th><th>Status</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let r of reservations()">
            <td>{{ r.reservationDate }}</td><td>{{ r.reservationTime }}</td><td>{{ r.customerName }}</td>
            <td>{{ r.partySize }}</td>
            <td>
              <select class="select" [ngModel]="r.status" (ngModelChange)="setStatus(r, $event)" style="max-width:130px">
                <option value="pending">Pending</option><option value="confirmed">Confirmed</option>
                <option value="seated">Seated</option><option value="cancelled">Cancelled</option>
              </select>
            </td>
            <td><button class="btn btn-ghost small" (click)="remove(r)">Delete</button></td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="reservations().length === 0">No reservations.</p>
    </div>

    <div class="overlay" *ngIf="openModal()" (click)="close()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <h3>New reservation</h3>
        <label>Customer name</label><input class="input" [(ngModel)]="form.customerName" />
        <label>Phone</label><input class="input" [(ngModel)]="form.customerPhone" />
        <label>Date</label><input class="input" type="date" [(ngModel)]="form.reservationDate" />
        <label>Time</label><input class="input" type="time" [(ngModel)]="form.reservationTime" />
        <label>Party size</label><input class="input" type="number" [(ngModel)]="form.partySize" />
        <div class="row" style="margin-top:14px; justify-content:flex-end">
          <button class="btn btn-ghost" (click)="close()">Cancel</button>
          <button class="btn btn-primary" (click)="save()">Save</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 400px; padding: 20px; }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
    .small { padding: 4px 8px; font-size: 12px; }
    input[type=date], input[type=time] { max-width: 180px; }
  `],
})
export class ReservationsComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  reservations = signal<Reservation[]>([]);
  date = todayKey();
  openModal = signal(false);
  form = { customerName: '', customerPhone: '', reservationDate: todayKey(), reservationTime: '18:00', partySize: 2 };

  ngOnInit(): void { this.load(); }
  load(): void {
    const q = this.date ? `?date=${this.date}` : '';
    this.api.get<Reservation[]>(`/api/reservations${q}`).subscribe((r) => this.reservations.set(r));
  }
  open(): void { this.form = { customerName: '', customerPhone: '', reservationDate: this.date || todayKey(), reservationTime: '18:00', partySize: 2 }; this.openModal.set(true); }
  close(): void { this.openModal.set(false); }
  save(): void {
    this.api.post('/api/reservations', this.form).subscribe({ next: () => { this.close(); this.load(); } });
  }
  setStatus(r: Reservation, status: string): void {
    this.api.put(`/api/reservations/${r.id}`, { status }).subscribe({ next: () => this.load() });
  }
  async remove(r: Reservation): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete reservation', message: 'Delete reservation?', danger: true }))) return;
    this.api.delete(`/api/reservations/${r.id}`).subscribe({ next: () => this.load() });
  }
}