import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { NgIf } from '@angular/common';
import { AuthService } from '../../core/auth.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'kai-login',
  standalone: true,
  imports: [FormsModule, NgIf, IconComponent],
  template: `
    <div class="auth">
      <div class="blob blob-a"></div>
      <div class="blob blob-b"></div>

      <div class="card">
        <aside class="hero">
          <div class="hero-inner">
            <img class="hero-logo" src="/assets/logo.png" alt="Tasty Grill" />
            <h2 class="hero-title">Tasty Grill</h2>
            <p class="hero-sub">Restaurant &amp; POS system</p>
            <ul class="hero-list">
              <li><span class="dot"></span> Point of sale &amp; orders</li>
              <li><span class="dot"></span> Kitchen &amp; tables</li>
              <li><span class="dot"></span> Reports &amp; loyalty</li>
            </ul>
          </div>
        </aside>

        <section class="panel">
          <div class="panel-inner">
            <h1>Welcome back</h1>
            <p class="sub">Sign in to your dashboard.</p>

            <form (ngSubmit)="submit()">
              <label class="field">
                <span class="field-ico"><kai-icon name="mail"></kai-icon></span>
                <input class="input" type="email" name="email" placeholder="Email" [(ngModel)]="email" required autocomplete="email" />
              </label>
              <label class="field">
                <span class="field-ico"><kai-icon name="lock"></kai-icon></span>
                <input class="input" type="password" name="password" placeholder="Password" [(ngModel)]="password" required autocomplete="current-password" />
              </label>

              <p class="error" *ngIf="error()">{{ error() }}</p>

              <button class="btn btn-primary submit-btn" [disabled]="loading()" type="submit">
                <span *ngIf="loading()" class="spinner"></span>
                {{ loading() ? 'Signing in…' : 'Sign in' }}
              </button>
            </form>

            <p class="hint">Demo: demo&#64;kai.pos · Demo12345</p>
            <p class="developed">Developed by <strong>BraeNova IT Solutions</strong></p>
          </div>
        </section>
      </div>
    </div>
  `,
  styles: [`
    .auth {
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 24px;
      background:
        radial-gradient(1200px 600px at 10% -10%, #e0e7ff 0%, transparent 60%),
        radial-gradient(1000px 500px at 110% 10%, #fee2e2 0%, transparent 55%),
        linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%);
      position: relative;
      overflow: hidden;
    }
    .blob { position: absolute; border-radius: 50%; filter: blur(60px); opacity: .5; z-index: 0; }
    .blob-a { width: 420px; height: 420px; background: #b91c1c; top: -120px; left: -80px; }
    .blob-b { width: 380px; height: 380px; background: #6366f1; bottom: -120px; right: -60px; }

    .card {
      position: relative;
      z-index: 1;
      width: 100%;
      max-width: 920px;
      display: grid;
      grid-template-columns: 1.05fr 1fr;
      background: rgba(255,255,255,.72);
      backdrop-filter: blur(22px) saturate(160%);
      -webkit-backdrop-filter: blur(22px) saturate(160%);
      border: 1px solid rgba(255,255,255,.6);
      border-radius: 28px;
      box-shadow: 0 30px 80px rgba(15,23,42,.25);
      overflow: hidden;
      animation: rise .5s cubic-bezier(.2,.9,.3,1.2);
    }

    .hero {
      background: linear-gradient(160deg, #b91c1c 0%, #7f1d1d 60%, #450a0a 100%);
      color: #fff;
      padding: 40px 36px;
      display: flex;
      align-items: center;
      position: relative;
      overflow: hidden;
    }
    .hero::after {
      content: '';
      position: absolute; inset: 0;
      background: radial-gradient(600px 300px at 80% -20%, rgba(255,255,255,.18), transparent 60%);
    }
    .hero-inner { position: relative; z-index: 1; }
    .hero-logo { width: 100%; height: auto; object-fit: cover; border-radius: 20px; box-shadow: 0 12px 30px rgba(0,0,0,.35); display: block; }
    .hero-title { margin: 18px 0 4px; font-size: 30px; font-weight: 800; letter-spacing: -.5px; }
    .hero-sub { margin: 0; opacity: .85; font-weight: 500; }
    .hero-list { list-style: none; margin: 26px 0 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
    .hero-list li { display: flex; align-items: center; gap: 10px; font-weight: 500; }
    .hero-list .dot { width: 8px; height: 8px; border-radius: 50%; background: #fca5a5; }

    .panel { padding: 44px 40px; display: flex; align-items: center; }
    .panel-inner { width: 100%; }
    h1 { margin: 0 0 6px; font-size: 26px; font-weight: 800; letter-spacing: -.5px; color: var(--text); }
    .sub { margin: 0 0 26px; color: var(--muted); }

    .field { position: relative; display: block; margin-bottom: 14px; }
    .field-ico { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); display: inline-flex; color: var(--muted); }
    .field .input { padding-left: 42px; height: 48px; border-radius: 12px; }
    .field .input:focus { border-color: var(--primary); box-shadow: 0 0 0 3px rgba(185,28,28,.15); }

    .submit-btn { width: 100%; height: 50px; border-radius: 12px; margin-top: 8px; font-weight: 600; display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
    .spinner { width: 16px; height: 16px; border: 2px solid rgba(255,255,255,.5); border-top-color: #fff; border-radius: 50%; animation: spin .7s linear infinite; }

    .error { color: var(--danger); font-size: 13px; min-height: 18px; margin: 6px 0 0; }
    .hint { margin: 20px 0 0; text-align: center; font-size: 12px; color: var(--muted); }
    .developed { margin: 8px 0 0; text-align: center; font-size: 11px; color: var(--muted); }
    .developed strong { color: var(--text); font-weight: 600; }

    @keyframes rise { from { opacity: 0; transform: translateY(14px) scale(.98); } to { opacity: 1; transform: none; } }
    @keyframes spin { to { transform: rotate(360deg); } }

    @media (max-width: 780px) {
      .card { grid-template-columns: 1fr; max-width: 440px; }
      .hero { display: none; }
      .panel { padding: 34px 26px; }
    }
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
        const name = res.user?.fullName || res.user?.email || 'there';
        localStorage.setItem('tasty-greet', name);
        this.auth.me().subscribe({
          next: () => this.router.navigate(['/dashboard']),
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