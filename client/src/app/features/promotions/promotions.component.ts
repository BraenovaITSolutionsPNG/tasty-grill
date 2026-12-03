import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Promotion } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';
import { DialogService } from '../../shared/dialog.service';

@Component({
  selector: 'kai-promotions',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Promotions</h1>
      <button class="btn btn-primary" (click)="open()">+ New slide</button>
    </div>
    <div class="grid" *ngIf="promotions().length; else none">
      <div class="kai-card promo" *ngFor="let p of promotions()">
        <div class="promo-img" *ngIf="p.imageUrl; else ph" [style.background-image]="'url(' + p.imageUrl + ')'"></div>
        <ng-template #ph><div class="promo-img placeholder"><kai-icon name="promotions"></kai-icon></div></ng-template>
        <div class="promo-body">
          <strong>{{ p.title }}</strong>
          <div class="muted">{{ p.subtitle }}</div>
          <div class="row">
            <span class="badge" [class.off]="!p.isActive">{{ p.isActive ? 'Active' : 'Hidden' }}</span>
            <div class="spacer"></div>
            <button class="btn btn-ghost small" (click)="remove(p)">Delete</button>
          </div>
        </div>
      </div>
    </div>
    <ng-template #none><p class="muted">No promotions yet.</p></ng-template>

    <div class="overlay" *ngIf="openModal()" (click)="close()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <h3>New promotion</h3>
        <label>Title</label><input class="input" [(ngModel)]="form.title" />
        <label>Subtitle</label><input class="input" [(ngModel)]="form.subtitle" />
        <label>Image URL</label><input class="input" [(ngModel)]="form.imageUrl" />
        <div class="row" style="margin-top:14px; justify-content:flex-end">
          <button class="btn btn-ghost" (click)="close()">Cancel</button>
          <button class="btn btn-primary" (click)="save()">Save</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .promo { overflow: hidden; }
    .promo-img { height: 120px; background-size: cover; background-position: center; display: grid; place-items: center; font-size: 28px; }
    .promo-img.placeholder { background: var(--bg); }
    .promo-body { padding: 12px; display: flex; flex-direction: column; gap: 6px; }
    .badge.off { background: #fee2e2; color: #b91c1c; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 400px; padding: 20px; }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
    .small { padding: 4px 8px; font-size: 12px; }
  `],
})
export class PromotionsComponent implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  promotions = signal<Promotion[]>([]);
  openModal = signal(false);
  form = { title: '', subtitle: '', imageUrl: '' };

  ngOnInit(): void { this.load(); }
  load(): void { this.api.get<Promotion[]>('/api/promotions').subscribe((p) => this.promotions.set(p)); }
  open(): void { this.form = { title: '', subtitle: '', imageUrl: '' }; this.openModal.set(true); }
  close(): void { this.openModal.set(false); }
  save(): void {
    this.api.post('/api/promotions', this.form).subscribe({ next: () => { this.close(); this.load(); } });
  }
  async remove(p: Promotion): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete promotion', message: 'Delete promotion?', danger: true }))) return;
    this.api.delete(`/api/promotions/${p.id}`).subscribe({ next: () => this.load() });
  }
}