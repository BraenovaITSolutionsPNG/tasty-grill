import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Cashup } from '../../core/models';
import { formatKina, formatDateTime } from '../../core/format';
import { DialogService } from '../../shared/dialog.service';

@Component({
  selector: 'kai-cashup',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Cashup</h1>
      <button class="btn btn-primary" (click)="close()">Close today's cashup</button>
    </div>
    <div class="kai-card" style="padding:8px 16px">
      <table class="table">
        <thead><tr><th>Closed</th><th>Cash</th><th>EFTPOS</th><th>Bank</th><th>Expenses</th><th>Net</th></tr></thead>
        <tbody>
          <tr *ngFor="let c of cashups()">
            <td>{{ dt(c.closedAt) }}</td>
            <td>{{ money(c.cashTotal) }}</td>
            <td>{{ money(c.eftposTotal) }}</td>
            <td>{{ money(c.bankTransferTotal) }}</td>
            <td>{{ money(c.expenses) }}</td>
            <td>{{ money(c.netSales) }}</td>
          </tr>
        </tbody>
      </table>
      <p class="muted" *ngIf="cashups().length === 0">No cashups yet.</p>
    </div>
  `,
  styles: [`h1 { font-size: 24px; }`],
})
export class CashupComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  cashups = signal<Cashup[]>([]);
  money = formatKina;
  dt = formatDateTime;

  ngOnInit(): void { this.load(); }
  load(): void { this.api.get<Cashup[]>('/api/cashup').subscribe((c) => this.cashups.set(c)); }

  async close(): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Close cashup', message: "Close today's cashup?" }))) return;
    this.api.post('/api/cashup', {}).subscribe({ next: () => this.load() });
  }
}