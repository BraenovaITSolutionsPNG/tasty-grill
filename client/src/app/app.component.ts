import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';

@Component({
  selector: 'tasty-root',
  standalone: true,
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
export class AppComponent {
  private auth = inject(AuthService);
  constructor() {
    // Hydrate the current user on app start if a token exists.
    if (this.auth.token() && !this.auth.user()) {
      this.auth.me().subscribe();
    }
  }
}