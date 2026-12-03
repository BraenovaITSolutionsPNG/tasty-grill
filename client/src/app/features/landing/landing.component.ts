import { Component, inject, signal } from '@angular/core';
import { NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';

@Component({
  selector: 'kai-landing',
  standalone: true,
  imports: [NgIf, FormsModule, RouterLink],
  template: `
    <div class="landing">
      <header class="nav">
        <div class="brand"><span class="logo">K</span> KAI POS</div>
        <nav class="links">
          <a href="#features">Features</a>
          <a href="#pricing">Pricing</a>
          <a routerLink="/login">Sign in</a>
          <a class="btn btn-primary" routerLink="/signup">Start free</a>
        </nav>
      </header>

      <section class="hero">
        <h1>Run your restaurant<br />with confidence.</h1>
        <p class="lead">
          KAI POS is the all-in-one restaurant operating system for Papua New Guinea —
          point of sale, orders, kitchen display, inventory and more. Priced in Kina.
        </p>
        <div class="row">
          <a class="btn btn-primary big" routerLink="/signup">Start your free trial</a>
          <a class="btn big" routerLink="/login">Sign in</a>
        </div>
      </section>

      <section class="features" id="features">
        <h2>Everything you need</h2>
        <div class="grid">
          <div class="kai-card feat"><div class="ico">🧾</div><h3>Fast POS</h3><p>Touch-friendly sales screen with instant receipts and all PNG payment methods.</p></div>
          <div class="kai-card feat"><div class="ico">👨‍🍳</div><h3>Kitchen Display</h3><p>Live order pipeline from new to served, with table status updates.</p></div>
          <div class="kai-card feat"><div class="ico">📦</div><h3>Inventory</h3><p>Track ingredients, recipes and low-stock alerts automatically.</p></div>
          <div class="kai-card feat"><div class="ico">📊</div><h3>Reports</h3><p>Daily sales, top products, payment splits and cashup reconciliation.</p></div>
          <div class="kai-card feat"><div class="ico">📱</div><h3>Digital Menu</h3><p>QR menu and online ordering your customers can use from any phone.</p></div>
          <div class="kai-card feat"><div class="ico">⭐</div><h3>Loyalty</h3><p>Reward regulars with points and redemptions built in.</p></div>
        </div>
      </section>

      <section class="steps" id="how">
        <h2>How it works</h2>
        <div class="grid steps-grid">
          <div class="kai-card step"><div class="num">1</div><h3>Sign up</h3><p>Create your account and your first restaurant is provisioned instantly with a starter menu.</p></div>
          <div class="kai-card step"><div class="num">2</div><h3>Activate</h3><p>Submit your subscription payment. An admin approves it and your dashboard unlocks.</p></div>
          <div class="kai-card step"><div class="num">3</div><h3>Start selling</h3><p>Ring up sales, manage tables and the kitchen, and watch your reports in real time.</p></div>
        </div>
      </section>

      <section class="cta-band">
        <h2>Ready to modernise your restaurant?</h2>
        <p class="lead">Join KAI POS and run everything from one simple dashboard.</p>
        <a class="btn btn-primary big" routerLink="/signup">Start your free trial</a>
      </section>

      <section class="pricing" id="pricing">
        <h2>Simple Kina pricing</h2>
        <div class="grid plans">
          <div class="kai-card plan">
            <h3>Starter</h3>
            <div class="price">K500<span>/mo</span></div>
            <ul><li>POS & orders</li><li>Products & categories</li><li>Daily dashboard</li><li>2 staff accounts</li></ul>
            <a class="btn btn-primary full" routerLink="/signup">Choose Starter</a>
          </div>
          <div class="kai-card plan featured">
            <h3>Business</h3>
            <div class="price">K1500<span>/mo</span></div>
            <ul><li>Everything in Starter</li><li>Tables & kitchen display</li><li>Inventory & recipes</li><li>Reports & loyalty</li><li>5 staff accounts</li></ul>
            <a class="btn btn-primary full" routerLink="/signup">Choose Business</a>
          </div>
          <div class="kai-card plan">
            <h3>Professional</h3>
            <div class="price">K2500<span>/mo</span></div>
            <ul><li>Everything in Business</li><li>Unlimited staff</li><li>Priority support</li><li>Dedicated onboarding</li></ul>
            <a class="btn btn-primary full" routerLink="/signup">Choose Professional</a>
          </div>
        </div>
      </section>

      <section class="contact" id="contact">
        <h2>Get in touch</h2>
        <form class="kai-card" (ngSubmit)="send()" style="padding:20px; max-width:520px">
          <input class="input" placeholder="Your name" [(ngModel)]="name" name="name" required />
          <input class="input" placeholder="Email" [(ngModel)]="email" name="email" type="email" required style="margin-top:10px" />
          <input class="input" placeholder="Subject" [(ngModel)]="subject" name="subject" required style="margin-top:10px" />
          <textarea class="textarea" placeholder="Message" [(ngModel)]="message" name="message" rows="4" required style="margin-top:10px"></textarea>
          <button class="btn btn-primary" style="margin-top:12px" type="submit">Send message</button>
          <p class="saved" *ngIf="sent()">Thanks — we'll be in touch ✓</p>
        </form>
      </section>

      <footer class="foot">
        <span>© {{ year }} KAI POS · Amuna IT Solutions</span>
      </footer>
    </div>
  `,
  styles: [`
    .landing { max-width: 1100px; margin: 0 auto; padding: 0 20px; }
    .nav { display:flex; align-items:center; justify-content:space-between; padding:18px 0; }
    .brand { display:flex; align-items:center; gap:10px; font-weight:700; font-size:18px; }
    .logo { background: var(--primary); color:#fff; width:32px; height:32px; border-radius:8px; display:grid; place-items:center; }
    .links { display:flex; align-items:center; gap:16px; }
    .links a { color: var(--text); font-weight:500; }
    .hero { text-align:center; padding:70px 20px; }
    .hero h1 { font-size:44px; line-height:1.1; margin:0 0 16px; }
    .lead { font-size:18px; color: var(--muted); max-width:640px; margin:0 auto 24px; }
    .row { display:flex; gap:12px; justify-content:center; }
    .big { padding:12px 22px; font-size:15px; }
    section { padding:50px 0; }
    h2 { text-align:center; font-size:30px; margin:0 0 28px; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:16px; }
    .feat { padding:20px; }
    .feat .ico { font-size:28px; }
    .feat h3 { margin:10px 0 6px; }
    .feat p { color: var(--muted); margin:0; }
    .steps-grid { grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); }
    .step { padding:20px; }
    .step .num { width:36px; height:36px; border-radius:999px; background:var(--primary-soft); color:var(--primary-dark); font-weight:700; display:grid; place-items:center; }
    .step h3 { margin:10px 0 6px; }
    .step p { color: var(--muted); margin:0; }
    .cta-band { text-align:center; background: var(--primary); color:#fff; border-radius:16px; padding:40px 20px; margin:20px 0; }
    .cta-band h2 { color:#fff; }
    .cta-band .lead { color: rgba(255,255,255,.85); }
    .cta-band .btn-primary { background:#fff; color:var(--primary-dark); border-color:#fff; }
    .plans { grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); }
    .plan { padding:24px; display:flex; flex-direction:column; gap:8px; }
    .plan.featured { border-color: var(--primary); box-shadow: 0 0 0 2px var(--primary-soft); }
    .plan h3 { margin:0; font-size:20px; }
    .price { font-size:32px; font-weight:700; color: var(--primary); }
    .price span { font-size:14px; color: var(--muted); font-weight:500; }
    .plan ul { list-style:none; padding:0; margin:8px 0; flex:1; }
    .plan li { padding:4px 0; color: var(--muted); }
    .full { width:100%; text-decoration:none; }
    .contact { display:flex; flex-direction:column; align-items:center; }
    .saved { color: var(--success); font-size:14px; }
    .foot { text-align:center; color: var(--muted); padding:30px 0; font-size:13px; }
    textarea { resize: vertical; }
    @media (max-width:640px){ .hero h1{font-size:32px;} .links a:not(.btn){display:none;} }
  `],
})
export class LandingComponent {
  private api = inject(ApiService);
  year = new Date().getFullYear();
  sent = signal(false);
  name = '';
  email = '';
  subject = '';
  message = '';

  send(): void {
    this.api.post('/api/public/messages', {
      name: this.name, email: this.email, subject: this.subject, message: this.message,
    }).subscribe({
      next: () => {
        this.sent.set(true);
        this.name = ''; this.email = ''; this.subject = ''; this.message = '';
        setTimeout(() => this.sent.set(false), 3000);
      },
    });
  }
}