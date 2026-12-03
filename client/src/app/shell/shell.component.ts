import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet, Router } from '@angular/router';
import { NgIf, NgFor } from '@angular/common';
import { AuthService } from '../core/auth.service';
import { ApiService } from '../core/api.service';
import { NAV_ITEMS, canAccess } from '../core/permissions';
import type { PlanName, StaffRole } from '../core/models';
import { formatKina } from '../core/format';

interface NavItem { path: string; label: string }

@Component({
  selector: 'kai-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NgIf, NgFor],
  template: `
    <div class="shell">
      <aside class="sidebar" [class.collapsed]="collapsed()">
        <div class="brand">
          <span class="logo">K</span>
          <span class="brand-name" *ngIf="!collapsed()">KAI POS</span>
        </div>
        <nav>
          <a *ngFor="let item of visibleNav()" [routerLink]="item.path" routerLinkActive="active"
             [routerLinkActiveOptions]="{ exact: true }" class="nav-link" [title]="item.label">
            <span class="nav-ico">{{ icon(item.path) }}</span>
            <span class="nav-label" *ngIf="!collapsed()">{{ item.label }}</span>
          </a>
          <a *ngIf="isAdmin()" routerLink="/admin" routerLinkActive="active" class="nav-link" title="Admin">
            <span class="nav-ico">⚙</span><span class="nav-label" *ngIf="!collapsed()">Admin</span>
          </a>
        </nav>
        <div class="sidebar-foot">
          <div class="restaurant-name" *ngIf="!collapsed()">{{ restaurantName() }}</div>
        </div>
      </aside>

      <div class="main">
        <header class="topbar">
          <button class="btn btn-ghost" (click)="toggleCollapse()">☰</button>
          <div class="spacer"></div>
          <span class="user-chip" *ngIf="auth.user() as u">{{ u.fullName || u.email }}</span>
          <span class="badge" *ngIf="plan()">{{ plan() }}</span>
          <button class="btn btn-ghost" (click)="logout()">Logout</button>
        </header>
        <main class="content">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: [`
    .shell { display: flex; min-height: 100vh; }
    .sidebar { width: 240px; background: #0f172a; color: #e2e8f0; display: flex; flex-direction: column; transition: width .15s; }
    .sidebar.collapsed { width: 68px; }
    .brand { display: flex; align-items: center; gap: 10px; padding: 18px 16px; font-weight: 700; font-size: 18px; }
    .logo { background: var(--primary); color: #fff; width: 32px; height: 32px; border-radius: 8px; display: grid; place-items: center; flex: 0 0 auto; }
    nav { display: flex; flex-direction: column; padding: 8px; gap: 2px; overflow-y: auto; }
    .nav-link { display: flex; align-items: center; gap: 12px; padding: 9px 12px; border-radius: 9px; color: #cbd5e1; font-weight: 500; }
    .nav-link:hover { background: rgba(255,255,255,.06); color: #fff; }
    .nav-link.active { background: var(--primary); color: #fff; }
    .nav-ico { width: 20px; text-align: center; flex: 0 0 auto; }
    .sidebar-foot { margin-top: auto; padding: 12px 16px; }
    .restaurant-name { font-size: 12px; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
    .topbar { display: flex; align-items: center; gap: 10px; padding: 10px 18px; background: var(--surface); border-bottom: 1px solid var(--border); }
    .spacer { flex: 1; }
    .user-chip { font-weight: 500; }
    .content { padding: 20px; overflow: auto; }
  `],
})
export class ShellComponent implements OnInit {
  readonly auth = inject(AuthService);
  private api = inject(ApiService);
  private router = inject(Router);

  collapsed = signal(false);
  role = signal<StaffRole>('cashier');
  plan = signal<PlanName | null>(null);
  restaurantName = signal('');
  isAdmin = computed(() => !!this.auth.user()?.isPlatformAdmin);

  visibleNav = computed<NavItem[]>(() =>
    NAV_ITEMS.filter((i) => canAccess(this.role(), i.path, this.plan() ?? undefined)),
  );

  ngOnInit(): void {
    if (!this.auth.user()) {
      this.auth.me().subscribe();
    }
    this.loadContext();
  }

  private loadContext(): void {
    this.api.get<{ restaurant: { name: string; id: string }; business: { plan: PlanName } | null }>(
      '/api/restaurants/current',
    ).subscribe({
      next: (res) => {
        this.restaurantName.set(res.restaurant.name);
        this.plan.set(res.business?.plan ?? 'starter');
        this.auth.setActiveRestaurant(res.restaurant.id);
        this.api.get<{ restaurants: { role: StaffRole; restaurant: { id: string } }[] }>('/api/auth/me').subscribe({
          next: (me) => {
            const membership = me.restaurants.find(
              (r) => r.restaurant.id === res.restaurant.id,
            );
            this.role.set(membership?.role ?? 'cashier');
          },
        });
      },
    });
  }

  toggleCollapse(): void {
    this.collapsed.update((v) => !v);
  }

  logout(): void {
    this.auth.logout();
  }

  icon(path: string): string {
    const map: Record<string, string> = {
      '/dashboard': '▤', '/pos': '🧾', '/orders': '📋', '/kitchen': '👨‍🍳', '/tables': '🪑',
      '/products': '🍽', '/categories': '🗂', '/inventory': '📦', '/recipes': '📖',
      '/bills': '🧾', '/cashup': '💰', '/reports': '📊', '/accounting': '📒', '/loyalty': '⭐',
      '/reservations': '📅', '/promotions': '📣', '/digital-menu': '📱', '/online-order-settings': '🌐',
      '/staff': '👥', '/shifts': '⏰', '/messages': '✉️', '/year-end-close': '📆',
      '/settings': '⚙️', '/subscription': '💳', '/owner': '🏠',
    };
    return map[path] ?? '•';
  }

  formatKina = formatKina;
}