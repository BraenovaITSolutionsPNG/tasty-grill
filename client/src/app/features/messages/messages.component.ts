import { Component, OnInit, inject, signal } from '@angular/core';
import { NgIf, NgFor } from '@angular/common';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { formatDateTime } from '../../core/format';

interface Message {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
}

@Component({
  selector: 'kai-messages',
  standalone: true,
  imports: [NgIf, NgFor],
  template: `
    <div class="row spread" style="margin-bottom:16px">
      <h1 style="margin:0">Messages</h1>
      <button class="btn" (click)="load()">Refresh</button>
    </div>
    <div class="kai-card" style="padding:8px 16px" *ngIf="messages().length; else none">
      <div class="msg" *ngFor="let m of messages()" [class.unread]="m.status === 'new'">
        <div class="row spread">
          <div><strong>{{ m.subject }}</strong> <span class="muted">— {{ m.name }} ({{ m.email }})</span></div>
          <div class="row">
            <span class="badge" *ngIf="m.status === 'new'">New</span>
            <button class="btn btn-ghost small" *ngIf="m.status === 'new'" (click)="markRead(m)">Mark read</button>
            <button class="btn btn-ghost small" (click)="remove(m)">Delete</button>
          </div>
        </div>
        <p class="msg-body">{{ m.message }}</p>
        <div class="muted">{{ dt(m.createdAt) }}</div>
      </div>
    </div>
    <ng-template #none><p class="muted">No messages.</p></ng-template>
  `,
  styles: [`
    h1 { font-size: 24px; }
    .msg { padding: 12px 0; border-bottom: 1px solid var(--border); }
    .msg.unread { background: var(--primary-soft); margin: 0 -16px; padding-left: 16px; padding-right: 16px; }
    .msg-body { white-space: pre-wrap; }
    .small { padding: 4px 8px; font-size: 12px; }
  `],
})
export class MessagesComponent implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  messages = signal<Message[]>([]);
  dt = formatDateTime;

  ngOnInit(): void { this.load(); }
  load(): void {
    const rid = this.auth.activeRestaurantId();
    const q = rid ? `?restaurantId=${rid}` : '';
    this.api.get<Message[]>(`/api/messages${q}`).subscribe((m) => this.messages.set(m));
  }
  markRead(m: Message): void {
    this.api.put(`/api/messages/${m.id}`, { status: 'read' }).subscribe({ next: () => this.load() });
  }
  remove(m: Message): void {
    this.api.delete(`/api/messages/${m.id}`).subscribe({ next: () => this.load() });
  }
}