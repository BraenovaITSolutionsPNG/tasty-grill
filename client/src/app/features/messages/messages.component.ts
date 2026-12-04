import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { io, Socket } from 'socket.io-client';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { formatDateTime } from '../../core/format';
import { DialogService } from '../../shared/dialog.service';
import { IconComponent } from '../../shared/icon.component';

interface Message {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'read' | 'archived';
  starred?: boolean;
  reply?: string | null;
  repliedAt?: string | null;
  createdAt: string;
}

@Component({
  selector: 'kai-messages',
  standalone: true,
  imports: [NgIf, NgFor, FormsModule, IconComponent],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Messages</h1>
      <div class="row">
        <input class="input search" placeholder="Search name, email, subject…" [(ngModel)]="search" />
        <button class="btn" (click)="exportCsv()" [disabled]="filtered().length === 0"><kai-icon name="reports"></kai-icon></button>
        <button class="btn" (click)="load()" [disabled]="loading()"><kai-icon name="shifts"></kai-icon></button>
      </div>
    </div>

    <div class="tabs">
      <button class="tab" [class.active]="status() === 'all'" (click)="setStatus('all')">All</button>
      <button class="tab" [class.active]="status() === 'new'" (click)="setStatus('new')">New <span class="c" *ngIf="newCount()">{{ newCount() }}</span></button>
      <button class="tab" [class.active]="status() === 'read'" (click)="setStatus('read')">Read</button>
      <button class="tab" [class.active]="status() === 'archived'" (click)="setStatus('archived')">Archived</button>
    </div>

    <div class="summary">
      <div class="kai-card sum"><div class="sum-label">Total</div><div class="sum-value">{{ messages().length }}</div></div>
      <div class="kai-card sum"><div class="sum-label">New</div><div class="sum-value">{{ newCount() }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Read</div><div class="sum-value">{{ readCount() }}</div></div>
      <div class="kai-card sum"><div class="sum-label">Archived</div><div class="sum-value">{{ archivedCount() }}</div></div>
    </div>

    <p class="error" *ngIf="error()">{{ error() }}</p>
    <div class="loading" *ngIf="loading()">Loading…</div>

    <div class="kai-card" style="padding:8px 16px" *ngIf="!loading()">
      <div class="msg" *ngFor="let m of filtered()" [class.unread]="m.status === 'new'">
        <div class="row spread">
          <div class="row">
            <button class="star" [class.on]="m.starred" (click)="toggleStar(m)" title="Star"><kai-icon name="loyalty"></kai-icon></button>
            <div><strong>{{ m.subject }}</strong> <span class="muted">— {{ m.name }} ({{ m.email }})</span></div>
          </div>
          <div class="row">
            <span class="badge" *ngIf="m.status === 'new'">New</span>
            <button class="btn btn-ghost small" *ngIf="m.status === 'new'" (click)="markRead(m)">Mark read</button>
            <button class="btn btn-ghost small" *ngIf="m.status !== 'archived'" (click)="setStatusOn(m, 'archived')">Archive</button>
            <button class="btn btn-ghost small" *ngIf="m.status === 'archived'" (click)="setStatusOn(m, 'read')">Unarchive</button>
            <button class="btn small" (click)="openReply(m)">Reply</button>
            <button class="btn btn-ghost small" (click)="remove(m)">Del</button>
          </div>
        </div>
        <p class="msg-body">{{ m.message }}</p>
        <div class="reply" *ngIf="m.reply"><strong>Reply:</strong> {{ m.reply }}<div class="muted small" *ngIf="m.repliedAt">{{ dt(m.repliedAt) }}</div></div>
        <div class="muted">{{ dt(m.createdAt) }}</div>
      </div>
      <p class="muted" *ngIf="filtered().length === 0">No messages.</p>
    </div>

    <div class="overlay" *ngIf="replyTo() as m" (click)="closeReply()">
      <div class="kai-card modal" (click)="$event.stopPropagation()">
        <h3>Reply to {{ m.name }}</h3>
        <p class="muted small">{{ m.email }} · {{ m.subject }}</p>
        <p class="msg-body">{{ m.message }}</p>
        <label>Reply</label>
        <textarea class="input" rows="4" [(ngModel)]="replyText"></textarea>
        <p class="error" *ngIf="error()">{{ error() }}</p>
        <div class="row" style="margin-top:14px; justify-content:flex-end">
          <button class="btn btn-ghost" (click)="closeReply()">Cancel</button>
          <button class="btn btn-primary" (click)="sendReply(m)">Send reply</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .search { flex: 1; min-width: 180px; }
    .tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
    .tab { padding: 8px 16px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-weight: 600; color: var(--text); cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
    .tab.active { background: var(--primary); color: #fff; border-color: var(--primary); box-shadow: 0 4px 12px rgba(185,28,28,.25); }
    .tab .c { background: var(--danger); color: #fff; border-radius: 999px; padding: 0 6px; font-size: 11px; }
    .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; margin-bottom: 16px; }
    .sum { padding: 12px 14px; }
    .sum-label { color: var(--muted); font-size: 13px; }
    .sum-value { font-size: 22px; font-weight: 700; margin-top: 4px; }
    .msg { padding: 12px 0; border-bottom: 1px solid var(--border); }
    .msg.unread { background: var(--primary-soft); margin: 0 -16px; padding-left: 16px; padding-right: 16px; }
    .msg-body { white-space: pre-wrap; margin: 8px 0; }
    .reply { background: var(--bg); border-radius: 8px; padding: 8px; margin: 8px 0; white-space: pre-wrap; }
    .star { background: none; border: none; color: var(--muted); cursor: pointer; padding: 0; display: inline-flex; }
    .star.on { color: #f59e0b; }
    .star.on svg { fill: #f59e0b; }
    .badge { background: var(--danger); color: #fff; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; }
    .row { gap: 6px; flex-wrap: wrap; }
    .small { font-size: 12px; }
    .btn.small { padding: 4px 8px; }
    .error { color: var(--danger); font-size: 13px; min-height: 16px; }
    .loading { color: var(--muted); padding: 30px; text-align: center; }
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,.5); display: grid; place-items: center; z-index: 40; padding: 20px; }
    .modal { width: 480px; max-height: 90vh; overflow-y: auto; padding: 20px; }
    label { display: block; margin: 10px 0 6px; font-weight: 500; }
  `],
})
export class MessagesComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private dialog = inject(DialogService);
  messages = signal<Message[]>([]);
  status = signal<'all' | 'new' | 'read' | 'archived'>('all');
  search = signal('');
  loading = signal(true);
  error = signal<string | null>(null);
  replyTo = signal<Message | null>(null);
  replyText = signal('');
  live = signal(false);
  private socket?: Socket;
  dt = formatDateTime;

  filtered = computed(() => {
    const s = this.status();
    const q = this.search().trim().toLowerCase();
    return this.messages().filter((m) => (s === 'all' || m.status === s) && (!q || m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) || m.subject.toLowerCase().includes(q) || m.message.toLowerCase().includes(q)));
  });
  newCount = computed(() => this.messages().filter((m) => m.status === 'new').length);
  readCount = computed(() => this.messages().filter((m) => m.status === 'read').length);
  archivedCount = computed(() => this.messages().filter((m) => m.status === 'archived').length);

  ngOnInit(): void { this.load(); this.connect(); }
  ngOnDestroy(): void { this.socket?.disconnect(); }

  private connect(): void {
    const token = this.auth.token();
    const restaurantId = this.auth.activeRestaurantId();
    if (!token || !restaurantId) return;
    this.socket = io({ auth: { token, restaurantId } });
    this.socket.on('connect', () => this.live.set(true));
    this.socket.on('disconnect', () => this.live.set(false));
    this.socket.on('order:updated', () => this.load(true));
  }

  load(silent = false): void {
    if (!silent) this.loading.set(true);
    this.error.set(null);
    const rid = this.auth.activeRestaurantId();
    const q = rid ? `?restaurantId=${rid}` : '';
    this.api.get<Message[]>(`/api/messages${q}`).subscribe({
      next: (m) => { this.messages.set(m); this.loading.set(false); },
      error: (e) => { this.error.set(e?.error?.error ?? 'Failed'); this.loading.set(false); },
    });
  }

  setStatus(s: 'all' | 'new' | 'read' | 'archived'): void { this.status.set(s); }
  markRead(m: Message): void { this.setStatusOn(m, 'read'); }
  setStatusOn(m: Message, s: Message['status']): void {
    this.api.put(`/api/messages/${m.id}`, { status: s }).subscribe({ next: () => this.load(true), error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }
  toggleStar(m: Message): void {
    this.api.put(`/api/messages/${m.id}`, { starred: !m.starred }).subscribe({ next: () => this.load(true), error: (e) => this.error.set(e?.error?.error ?? 'Failed') });
  }

  openReply(m: Message): void { this.replyTo.set(m); this.replyText.set(''); this.error.set(null); }
  closeReply(): void { this.replyTo.set(null); }
  sendReply(m: Message): void {
    if (!this.replyText().trim()) return;
    this.api.put(`/api/messages/${m.id}`, { reply: this.replyText(), status: 'read' }).subscribe({
      next: () => { this.closeReply(); this.load(true); },
      error: (e) => this.error.set(e?.error?.error ?? 'Failed'),
    });
  }

  async remove(m: Message): Promise<void> {
    if (!(await this.dialog.confirm({ title: 'Delete message', message: 'Delete this message?', danger: true }))) return;
    this.api.delete(`/api/messages/${m.id}`).subscribe({ next: () => this.load(true) });
  }

  exportCsv(): void {
    const head = ['Name', 'Email', 'Subject', 'Status', 'Starred', 'Created'];
    const body = this.filtered().map((m) => [m.name, m.email, m.subject.replace(/,/g, ' '), m.status, m.starred ? 'Yes' : 'No', m.createdAt].join(','));
    const csv = [head.join(','), ...body].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'messages.csv'; a.click();
    URL.revokeObjectURL(url);
  }
}