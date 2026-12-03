import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Expense } from '../../core/models';
import { formatKina, formatDate } from '../../core/format';

const CATEGORIES = ['Rent', 'Utilities', 'Salaries', 'Supplies', 'Transport', 'Maintenance', 'Other'];

@Component({
  selector: 'kai-accounting',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Accounting — Expenses</h1>
    </div>
    <div class="kai-card" style="padding:16px; margin-bottom:16px">
      <div class="row">
        <select class="select" [(ngModel)]="category" style="max-width:160px">
          <option *ngFor="let c of categories" [value]="c">{{ c }}</option>
        </select>
        <input class="input" type="number" placeholder="Amount (K)" [(ngModel)]="amount" style="max-width:140px" />
        <input class="input" placeholder="Note" [(ngModel)]="note" />
        <button class="btn btn-primary" (click)="add()">Add expense</button>
      </div>
    </div>
    <div class="kai-card" style="padding:8px 16px">
      <table class="table">
        <thead><tr><th>Date</th><th>Category</th><th>Note</th><th>Amount</th><th></th></tr></thead>
        <tbody>
          <tr *ngFor="let e of expenses()">
            <td>{{ date(e.createdAt) }}</td><td>{{ e.category }}</td><td>{{ e.note || '—' }}</td><td>{{ money(e.amount) }}</td>
            <td><button class="btn btn-ghost small" (click)="remove(e)">Delete</button></td>
          </tr>
        </tbody>
      </table>
      <div class="row spread total" style="padding-top:10px">
        <strong>Total</strong><strong>{{ money(total()) }}</strong>
      </div>
    </div>
  `,
  styles: [`h1 { font-size: 24px; } .small { padding: 4px 8px; font-size: 12px; } .total { font-size: 16px; }`],
})
export class AccountingComponent implements OnInit {
  private api = inject(ApiService);
  expenses = signal<Expense[]>([]);
  categories = CATEGORIES;
  category = 'Supplies';
  amount = 0;
  note = '';
  money = formatKina;
  date = formatDate;

  ngOnInit(): void { this.load(); }
  load(): void { this.api.get<Expense[]>('/api/accounting/expenses').subscribe((e) => this.expenses.set(e)); }
  total(): number { return this.expenses().reduce((s, e) => s + e.amount, 0); }

  add(): void {
    this.api.post('/api/accounting/expenses', {
      category: this.category, amount: Number(this.amount), note: this.note,
    }).subscribe({ next: () => { this.amount = 0; this.note = ''; this.load(); } });
  }
  remove(e: Expense): void {
    this.api.delete(`/api/accounting/expenses/${e.id}`).subscribe({ next: () => this.load() });
  }
}