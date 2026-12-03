import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NgIf } from '@angular/common';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'kai-login',
  standalone: true,
  imports: [FormsModule, RouterLink, NgIf],
  template: `
    <div class="auth-wrap">
      <div class="kai-card auth-card">
        <div class="brand"><span class="logo">K</span> KAI POS</div>
        <h1>Welcome back</h1>
        <p class="muted">Sign in to your restaurant dashboard.</p>
        <form (ngSubmit)="submit()">
          <label>Email</label>
          <input class="input" type="email" name="email" [(ngModel)]="email" required autocomplete="email" />
          <label>Password</label>
          <input class="input" type="password" name="password" [(ngModel)]="password" required autocomplete="current-password" />
          <p class="error" *ngIf="error()">{{ error() }}</p>
          <button class="btn btn-primary full" [disabled]="loading()" type="submit">
            {{ loading() ? 'Signing in…' : 'Sign in' }}
          </button>
        </form>
        <p class="muted center">New here? <a routerLink="/signup">Create an account</a></p>
        <p class="hint center">Demo: demo&#64;kai.pos / Demo12345</p>
      </div>
    </div>
  `,
  styles: [`
    .auth-wrap { min-height: 100vh; display: grid; place-items: center; padding: 20px; }
    .auth-card { width: 100%; max-width: 400px; padding: 28px; }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 18px; margin-bottom: 18px; }
    .logo { background: var(--primary); color: #fff; width: 32px; height: 32px; border-radius: 8px; display: grid; place-items: center; }
    h1 { margin: 0 0 4px; font-size: 22px; }
    label { display: block; margin: 14px 0 6px; font-weight: 500; }
    .full { width: 100%; margin-top: 18px; }
    .error { color: var(--danger); font-size: 13px; min-height: 18px; margin: 8px 0 0; }
    .center { text-align: center; }
    .hint { font-size: 12px; }
  `],
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  email = '';
  password = '';
  loading = signal(false);
  error = signal<string | null>(null);

  submit(): void {
    this.error.set(null);
    this.loading.set(true);
    this.auth.login(this.email, this.password).subscribe({
      next: (res) => {
        this.auth.me().subscribe({
          next: () => this.router.navigate([res.next && res.requiresActivation ? '/subscription' : '/dashboard']),
          error: () => this.router.navigate(['/dashboard']),
        });
      },
      error: (err) => {
        this.error.set(err.error?.error ?? 'Login failed');
        this.loading.set(false);
      },
    });
  }
}