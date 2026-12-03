import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NgIf, NgFor } from '@angular/common';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'kai-signup',
  standalone: true,
  imports: [FormsModule, RouterLink, NgIf, NgFor],
  template: `
    <div class="auth-wrap">
      <div class="kai-card auth-card">
        <div class="brand"><span class="logo">TG</span> Tasty Grill</div>
        <h1>Create your account</h1>
        <p class="muted">Start your 1 restaurant workspace.</p>
        <form (ngSubmit)="submit()">
          <label>Full name</label>
          <input class="input" name="fullName" [(ngModel)]="fullName" required />
          <label>Business name</label>
          <input class="input" name="businessName" [(ngModel)]="businessName" placeholder="e.g. My Cafe" />
          <label>Email</label>
          <input class="input" type="email" name="email" [(ngModel)]="email" required />
          <label>Password</label>
          <input class="input" type="password" name="password" [(ngModel)]="password" required />
          <p class="error" *ngIf="error()">{{ error() }}</p>
          <button class="btn btn-primary full" [disabled]="loading()" type="submit">
            {{ loading() ? 'Creating…' : 'Create account' }}
          </button>
        </form>
        <p class="muted center">Already registered? <a routerLink="/login">Sign in</a></p>
      </div>
    </div>
  `,
  styles: [`
    .auth-wrap { min-height: 100vh; display: grid; place-items: center; padding: 20px; }
    .auth-card { width: 100%; max-width: 440px; padding: 28px; }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 18px; margin-bottom: 18px; }
    .logo { background: var(--primary); color: #fff; width: 32px; height: 32px; border-radius: 8px; display: grid; place-items: center; }
    h1 { margin: 0 0 4px; font-size: 22px; }
    label { display: block; margin: 12px 0 6px; font-weight: 500; }
    .full { width: 100%; margin-top: 18px; }
    .error { color: var(--danger); font-size: 13px; min-height: 18px; margin: 8px 0 0; }
    .center { text-align: center; }
  `],
})
export class SignupComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  fullName = '';
  businessName = '';
  email = '';
  password = '';
  loading = signal(false);
  error = signal<string | null>(null);

  submit(): void {
    this.error.set(null);
    if (this.password.length < 8) {
      this.error.set('Password must be at least 8 characters.');
      return;
    }
    this.loading.set(true);
    this.auth.signup({
      fullName: this.fullName,
      businessName: this.businessName,
      email: this.email,
      password: this.password,
      plan: 'starter',
      cycle: 'monthly',
    }).subscribe({
      next: () => {
        this.auth.me().subscribe({
          next: () => this.router.navigate(['/dashboard']),
          error: () => this.router.navigate(['/dashboard']),
        });
      },
      error: (err) => {
        this.error.set(err.error?.error ?? 'Sign up failed');
        this.loading.set(false);
      },
    });
  }
}