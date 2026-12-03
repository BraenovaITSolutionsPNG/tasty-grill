import { Component, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogService, DialogState } from './dialog.service';

@Component({
  selector: 'kai-dialog-host',
  standalone: true,
  imports: [NgIf, FormsModule],
  template: `
    <div class="dlg-overlay" *ngIf="state() as s" (click)="overlay(s)">
      <div class="dlg kai-card" [class.danger]="s.danger" (click)="$event.stopPropagation()">
        <div class="dlg-icon" [class.danger]="s.danger">
          <svg *ngIf="s.kind === 'alert'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <svg *ngIf="s.kind === 'confirm'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          <svg *ngIf="s.kind === 'prompt'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
        </div>
        <h3 class="dlg-title">{{ s.title }}</h3>
        <p class="dlg-msg">{{ s.message }}</p>
        <input
          *ngIf="s.kind === 'prompt'"
          class="input dlg-input"
          [type]="s.inputType"
          [placeholder]="s.placeholder"
          [ngModel]="value()"
          (ngModelChange)="value.set($event)"
          (keydown.enter)="accept(s)"
          (keydown.escape)="cancel()"
        />
        <div class="dlg-actions">
          <button *ngIf="s.kind !== 'alert'" class="btn btn-ghost" (click)="cancel()">{{ s.cancelText }}</button>
          <button class="btn" [class.btn-danger]="s.danger" [class.btn-primary]="!s.danger" (click)="accept(s)">{{ s.confirmText }}</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .dlg-overlay {
      position: fixed; inset: 0; z-index: 1000;
      background: rgba(15, 23, 42, 0.45);
      backdrop-filter: blur(4px);
      -webkit-backdrop-filter: blur(4px);
      display: grid; place-items: center; padding: 20px;
      animation: dlg-fade .15s ease;
    }
    .dlg {
      width: 420px; max-width: 100%; padding: 24px;
      text-align: center;
      animation: dlg-pop .18s cubic-bezier(.2,.9,.3,1.2);
    }
    .dlg-icon {
      width: 52px; height: 52px; margin: 0 auto 14px;
      display: grid; place-items: center;
      border-radius: 50%;
      background: var(--primary-soft);
      color: var(--primary);
    }
    .dlg-icon svg { width: 26px; height: 26px; }
    .dlg-icon.danger { background: #fee2e2; color: var(--danger); }
    .dlg.danger { border-top: 3px solid var(--danger); }
    .dlg-title { margin: 0 0 8px; font-size: 18px; }
    .dlg-msg { margin: 0 0 4px; color: var(--muted); white-space: pre-wrap; }
    .dlg-input { margin: 14px 0 4px; }
    .dlg-actions { display: flex; gap: 10px; justify-content: center; margin-top: 20px; }
    .dlg-actions .btn { flex: 1; }
    @keyframes dlg-fade { from { opacity: 0; } to { opacity: 1; } }
    @keyframes dlg-pop { from { opacity: 0; transform: translateY(8px) scale(.96); } to { opacity: 1; transform: none; } }
  `],
})
export class DialogHostComponent {
  private dialog = inject(DialogService);
  state = toSignal(this.dialog.state, { initialValue: null });
  value = signal('');

  constructor() {
    effect(() => {
      const s = this.state();
      this.value.set(s?.defaultValue ?? '');
    });
  }

  accept(_s: DialogState): void {
    this.dialog.submit(this.value());
  }
  cancel(): void {
    this.dialog.cancel();
  }
  overlay(s: DialogState): void {
    if (s.kind === 'alert') this.dialog.submit('');
    else this.dialog.cancel();
  }
}