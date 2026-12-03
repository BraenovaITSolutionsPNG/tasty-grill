import { Injectable, computed, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap } from 'rxjs/operators';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string | null;
  isPlatformAdmin: boolean;
}

export interface RestaurantMembership {
  restaurant: { id: string; name: string; [k: string]: unknown };
  role: string;
  business: { id: string; plan: string; isActive: boolean; [k: string]: unknown } | null;
}

interface AuthResponse {
  token: string;
  user: AuthUser;
  requiresActivation?: boolean;
  next?: string;
  business?: unknown;
}

const TOKEN_KEY = 'kai.token';
const USER_KEY = 'kai.user';
const RESTAURANT_KEY = 'kai.restaurant';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly _user = signal<AuthUser | null>(this.readStored(USER_KEY));
  readonly user = this._user.asReadonly();
  readonly isAuthenticated = computed(() => !!this._user());

  constructor(private http: HttpClient, private router: Router) {}

  token(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  activeRestaurantId(): string | null {
    return localStorage.getItem(RESTAURANT_KEY);
  }

  setActiveRestaurant(id: string): void {
    localStorage.setItem(RESTAURANT_KEY, id);
  }

  login(email: string, password: string) {
    return this.http.post<AuthResponse>('/api/auth/login', { email, password }).pipe(
      tap((res) => this.persist(res)),
    );
  }

  signup(payload: {
    fullName: string;
    businessName: string;
    email: string;
    password: string;
    plan: string;
    cycle: string;
  }) {
    return this.http.post<AuthResponse>('/api/auth/signup', payload).pipe(
      tap((res) => this.persist(res)),
    );
  }

  me() {
    return this.http.get<{ user: AuthUser; restaurants: RestaurantMembership[] }>('/api/auth/me').pipe(
      tap((res) => {
        this._user.set(res.user);
        localStorage.setItem(USER_KEY, JSON.stringify(res.user));
        if (!this.activeRestaurantId() && res.restaurants[0]) {
          this.setActiveRestaurant(res.restaurants[0].restaurant.id);
        }
      }),
    );
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(RESTAURANT_KEY);
    this._user.set(null);
    this.router.navigate(['/login']);
  }

  private persist(res: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, res.token);
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    this._user.set(res.user);
  }

  private readStored<T>(key: string): T | null {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  }
}