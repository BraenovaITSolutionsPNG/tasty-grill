import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet, Router } from '@angular/router';
import { NgIf, NgFor } from '@angular/common';
import { AuthService } from '../core/auth.service';
import { ApiService } from '../core/api.service';
import { NAV_ITEMS, canAccess } from '../core/permissions';
import type { StaffRole } from '../core/models';
import { formatKina } from '../core/format';
import { IconComponent } from '../shared/icon.component';

interface NavItem { path: string; label: string }

const NAV_GROUPS: { key: string; label: string; paths: string[] }[] = [
  { key: 'dashboard', label: 'Overview', paths: ['/dashboard'] },
  { key: 'pos', label: 'Operations', paths: ['/pos', '/orders', '/kitchen', '/tables'] },
  { key: 'products', label: 'Menu', paths: ['/products', '/categories', '/inventory', '/recipes'] },
  { key: 'cashup', label: 'Finance', paths: ['/bills', '/cashup', '/reports', '/accounting'] },
  { key: 'loyalty', label: 'Engagement', paths: ['/loyalty', '/reservations', '/promotions', '/digital-menu', '/online-order-settings'] },
  { key: 'staff', label: 'Management', paths: ['/staff', '/shifts', '/messages', '/broadcast', '/year-end-close'] },
  { key: 'settings', label: 'System', paths: ['/settings', '/owner'] },
];

@Component({
  selector: 'kai-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NgIf, NgFor, IconComponent],
  template: `
    <div class="shell">
      <div class="toast" *ngIf="greet() as g"><span class="toast-ico"><kai-icon name="check"></kai-icon></span> Welcome back {{ g }}!</div>
      <aside class="sidebar" [class.collapsed]="collapsed()">
        <div class="brand">
          <img class="brand-logo" *ngIf="restaurantLogo()" [src]="restaurantLogo()" alt="Logo" />
        </div>
        <nav>
          <ng-container *ngIf="!collapsed(); else flatNav">
            <ng-container *ngFor="let g of groups()">
              <button class="nav-group-head" (click)="toggleGroup(g.key)">
                <span class="nav-ico"><kai-icon [name]="g.key"></kai-icon></span>
                <span class="nav-label">{{ g.label }}</span>
                <span class="caret" [class.open]="!isGroupCollapsed(g.key)"><kai-icon name="chevron"></kai-icon></span>
              </button>
              <ng-container *ngIf="!isGroupCollapsed(g.key)">
                <a *ngFor="let item of g.items" [routerLink]="item.path" routerLinkActive="active"
                   [routerLinkActiveOptions]="{ exact: true }" class="nav-link" [title]="item.label">
                  <span class="nav-ico"><kai-icon [name]="icon(item.path)"></kai-icon></span>
                  <span class="nav-label">{{ item.label }}</span>
                </a>
              </ng-container>
            </ng-container>
            <a *ngIf="isAdmin()" routerLink="/admin" routerLinkActive="active" class="nav-link" title="Admin">
              <span class="nav-ico"><kai-icon name="settings"></kai-icon></span><span class="nav-label" *ngIf="!collapsed()">Admin</span>
            </a>
          </ng-container>
          <ng-template #flatNav>
            <a *ngFor="let item of visibleNav()" [routerLink]="item.path" routerLinkActive="active"
               [routerLinkActiveOptions]="{ exact: true }" class="nav-link" [title]="item.label">
              <span class="nav-ico"><kai-icon [name]="icon(item.path)"></kai-icon></span>
            </a>
            <a *ngIf="isAdmin()" routerLink="/admin" routerLinkActive="active" class="nav-link" title="Admin">
              <span class="nav-ico"><kai-icon name="settings"></kai-icon></span>
            </a>
          </ng-template>
        </nav>
        <div class="sidebar-foot">
          <div class="restaurant-name" *ngIf="!collapsed()">
            <span class="rest-name">{{ restaurantName() }}</span>
            <span class="version">{{ version }}</span>
          </div>
          <div class="developed" *ngIf="!collapsed()">Developed by <strong>BraeNova IT Solutions</strong></div>
        </div>
      </aside>

      <div class="main">
        <header class="topbar">
          <button class="btn btn-ghost" (click)="toggleCollapse()"><kai-icon name="menu"></kai-icon></button>
          <div class="spacer"></div>
          <span class="user-chip" *ngIf="auth.user() as u">{{ u.fullName || u.email }}</span>
          <button class="btn btn-danger" (click)="logout()">Logout</button>
        </header>
        <main class="content">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: [`
    .shell { display: flex; min-height: 100vh; }
    .sidebar {
      width: 240px;
      background: #ff5722;
      backdrop-filter: blur(20px) saturate(180%);
      -webkit-backdrop-filter: blur(20px) saturate(180%);
      border-right: 1px solid rgba(148, 163, 184, 0.35);
      box-shadow: 0 8px 32px rgba(15, 23, 42, 0.22);
      color: #e2e8f0;
      display: flex;
      flex-direction: column;
      transition: width .15s;
    }
    .sidebar.collapsed { width: 72px; }
    .brand { display: flex; align-items: center; justify-content: center; width: 100%; padding: 16px 12px; }
    .brand-logo {
      width: 100%;
      height: auto;
      object-fit: contain;
      border-radius: 16px;
      flex: 0 0 auto;
      filter: drop-shadow(0 6px 16px rgba(0, 0, 0, 0.35));
    }
    .sidebar.collapsed .brand { padding: 12px 8px; }
    nav { display: flex; flex-direction: column; padding: 8px; gap: 2px; overflow-y: auto; }
    .nav-group-head { display: flex; align-items: center; gap: 12px; width: 100%; padding: 8px 12px; background: none; border: none; color: #fff; font-weight: 600; font-size: 12px; letter-spacing: .4px; text-transform: uppercase; cursor: pointer; }
    .nav-group-head:hover { background: rgba(255,255,255,.15); color: #fff; }
    .nav-group-head .caret { margin-left: auto; display: inline-flex; transition: transform .15s; }
    .nav-group-head .caret.open { transform: rotate(180deg); }
    .nav-link { display: flex; align-items: center; gap: 12px; padding: 9px 12px; border-radius: 9px; color: #fff; font-weight: 500; }
    .nav-link:hover { background: rgba(255,255,255,.15); color: #fff; }
    .nav-link.active { background: var(--primary); color: #fff; }
    .nav-ico { width: 20px; text-align: center; flex: 0 0 auto; font-size: 18px; display: inline-flex; align-items: center; justify-content: center; }
    .sidebar-foot { margin-top: auto; padding: 12px 16px; }
    .restaurant-name { font-size: 12px; color: #94a3b8; display: flex; align-items: center; gap: 8px; }
    .restaurant-name .rest-name { color: #e2e8f0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .restaurant-name .version { margin-left: auto; font-size: 11px; font-weight: 600; color: #cbd5e1; background: rgba(148,163,184,.2); padding: 1px 6px; border-radius: 999px; }
    .developed { margin-top: 6px; font-size: 11px; color: #64748b; }
    .developed strong { color: #94a3b8; font-weight: 600; }
    .main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
    .topbar { display: flex; align-items: center; gap: 10px; padding: 10px 18px; background: var(--surface); border-bottom: 1px solid var(--border); }
    .spacer { flex: 1; }
    .user-chip { font-weight: 500; }
    .content { padding: 20px; overflow: auto; }
    .toast { position: fixed; top: 18px; right: 18px; z-index: 60; display: inline-flex; align-items: center; gap: 10px; background: var(--surface); color: var(--text); border: 1px solid var(--border); box-shadow: 0 10px 30px rgba(15,23,42,.18); padding: 12px 16px; border-radius: 12px; font-weight: 600; animation: toast-in .2s ease; }
    .toast-ico { display: inline-flex; width: 22px; height: 22px; align-items: center; justify-content: center; border-radius: 50%; background: #dcfce7; color: var(--success); }
    @keyframes toast-in { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: none; } }
  `],
})
export class ShellComponent implements OnInit {
  readonly auth = inject(AuthService);
  private api = inject(ApiService);
  private router = inject(Router);

  collapsed = signal(false);
  version = 'v1.0.0';
  greet = signal<string | null>(null);
  role = signal<StaffRole>((localStorage.getItem('tasty-role') as StaffRole) || 'cashier');
  restaurantName = signal('');
  restaurantLogo = signal('');
  contextLoaded = signal(false);
  isAdmin = computed(() => !!this.auth.user()?.isPlatformAdmin);

  visibleNav = computed<NavItem[]>(() =>
    NAV_ITEMS.filter((i) => canAccess(this.role(), i.path)),
  );

  collapsedGroups = signal<Set<string>>(new Set(NAV_GROUPS.map((g) => g.key)));
  groups = computed(() =>
    NAV_GROUPS.map((g) => ({
      key: g.key,
      label: g.label,
      items: g.paths
        .map((p) => ({ path: p, label: NAV_ITEMS.find((i) => i.path === p)?.label ?? p }))
        .filter((i) => canAccess(this.role(), i.path)),
    })).filter((g) => g.items.length > 0),
  );
  isGroupCollapsed(key: string): boolean { return this.collapsedGroups().has(key); }
  toggleGroup(key: string): void {
    this.collapsedGroups.update((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  }

  ngOnInit(): void {
    if (!this.auth.user()) {
      this.auth.me().subscribe();
    }
    const g = localStorage.getItem('tasty-greet');
    if (g) {
      localStorage.removeItem('tasty-greet');
      this.greet.set(g);
      setTimeout(() => this.greet.set(null), 4500);
    }
    this.loadContext();
  }

  private loadContext(): void {
    this.api.get<{ restaurant: { name: string; id: string; faviconUrl?: string | null; logoUrl?: string | null } }>(
      '/api/restaurants/current',
    ).subscribe({
      next: (res) => {
        this.restaurantName.set(res.restaurant.name);
        this.restaurantLogo.set(res.restaurant.logoUrl || '');
        this.auth.setActiveRestaurant(res.restaurant.id);
        this.applyFavicon(res.restaurant.faviconUrl);
        this.api.get<{ restaurants: { role: StaffRole; restaurant: { id: string } }[] }>('/api/auth/me').subscribe({
          next: (me) => {
            const membership =
              me.restaurants.find((r) => r.restaurant.id === res.restaurant.id) ??
              me.restaurants[0];
            const resolved = membership?.role ?? 'cashier';
            this.role.set(resolved);
            localStorage.setItem('tasty-role', resolved);
            this.contextLoaded.set(true);
          },
          error: () => this.contextLoaded.set(true),
        });
      },
      error: () => this.contextLoaded.set(true),
    });
  }

  toggleCollapse(): void {
    this.collapsed.update((v) => !v);
  }

  private applyFavicon(url?: string | null): void {
    if (!url) return;
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
    link.href = url;
  }

  logout(): void {
    localStorage.removeItem('tasty-role');
    this.auth.logout();
  }

  icon(path: string): string {
    const map: Record<string, string> = {
      '/dashboard': 'dashboard', '/pos': 'pos', '/orders': 'orders', '/kitchen': 'kitchen', '/tables': 'tables',
      '/products': 'products', '/categories': 'categories', '/inventory': 'inventory', '/recipes': 'recipes',
      '/bills': 'bills', '/cashup': 'cashup', '/reports': 'reports', '/accounting': 'accounting', '/loyalty': 'loyalty',
      '/reservations': 'reservations', '/promotions': 'promotions', '/digital-menu': 'digital-menu', '/online-order-settings': 'globe',
      '/staff': 'staff', '/shifts': 'shifts', '/messages': 'messages', '/year-end-close': 'year-end-close',
      '/settings': 'settings', '/subscription': 'subscription', '/owner': 'owner',
    };
    return map[path] ?? 'dot';
  }

  formatKina = formatKina;
}