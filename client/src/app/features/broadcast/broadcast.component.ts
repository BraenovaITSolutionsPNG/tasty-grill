import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { BroadcastMessage } from '../../core/models';
import { formatDateTime } from '../../core/format';
import { DialogService } from '../../shared/dialog.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'kai-broadcast',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Broadcast</h1>
      <span class="muted small">Send an announcement to all users</span>
    </div>

    <p class="error" *ngIf="error()">{{ error() }}</p>

    <div class="kai-card compose">
      <input class="input" placeholder="Title (optional)" [(ngModel)]="title" />
      <textarea class="input" rows="3" placeholder="Message to all users…" [(ngModel)]="message"></textarea>
      <button class="btn btn-primary" (click)="send()" [disabled]="!message.trim() || sending()">{{ sending() ? 'Sending…' : 'Broadcast' }}</button>
    </div>

    <div class="kai-card list" style="padding:8px 16px; margin-top:16px">
      <div class="bc" *ngFor="let b of items()">
        <div class="row spread">
          <strong>{{ b.title }}</strong>
          <div class="row">
            <span class="muted small">{{ b.senderName || 'User' }} · {{ dt(b.createdAt) }}</span>
            <button class="btn btn-ghost small" *ngIf="b.senderId === auth.user()?.id || auth.user()?.isPlatformAdmin" (click)="remove(b)">Del</button>
          </div>
        </div>
        <p class="msg">{{ b.message }}</p>
      </div>
      <p class="muted" *ngIf="items().length === 0">No broadcasts yet.</p>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .compose { padding: 16px; display: flex; flex-direction: column; gap: 10px; }
    .list { margin-top: 16px; }
    .bc { padding: 12px 0; border-bottom: 1px solid var(--border); }
    .bc:last-child { border-bottom: none; }
    .msg { white-space: pre-wrap; margin: 8px 0 0; }
    .small { font-size: 12px; }
    .btn.small { padding: 4px 8px; }
    .row { gap: 6px; flex-wrap: wrap; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
  `],
})
export class BroadcastComponent implements OnInit {
  private api = inject(ApiService);
  auth = inject(AuthService);
  private dialog = inject(DialogService);
  items = signal<BroadcastMessage[]>([]);
  title = '';
  message = '';
  sending = signal(false);
  error = signal<string | null>(null);
  dt = formatDateTime;

  ngOnInit(): void { this.load(); }

  load(): void {
    this.api.get<BroadcastMessage[]>('/api/broadcasts').subscribe({
      next: (b) => this.items.set(b),
      error: (e) => this.error.set(e?.error?.error ?? 'Failed'),
    });
  }

  send(): void {
    if (!this.message.trim()) return;
    this.sending.set(true);
    this.error.set(null);
    this.api.post('/api/broadcasts', { title: this.title, message: this.message }).subscribe({
      next: () => { this.title = ''; this.message = ''; this.sending.set(false); this.load(); },
      error: (e) => { this.sending.set(false); this.error.set(e?.error?.error ?? 'Failed'); },
    });
  }

  async remove(b: BroadcastMessage): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete broadcast', message: 'Delete this broadcast?', danger: true }))) return;
    this.api.delete(`/api/broadcasts/${b.id}`).subscribe({ next: () => this.load() });
  }
}