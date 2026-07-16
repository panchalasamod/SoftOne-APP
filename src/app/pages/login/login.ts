import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { MessageService } from '../../services/message.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);

  username = 'admin';
  password = 'admin123';
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  submit(): void {
    this.error.set(null);
    this.loading.set(true);

    this.auth.login({ username: this.username, password: this.password }).subscribe({
      next: (res) => {
        this.loading.set(false);
        if (res.success) {
          this.messages.success(`Welcome, ${res.username}!`);
          this.router.navigate(['/tasks']);
        } else {
          this.error.set(res.message || 'Login failed.');
        }
      },
      error: (err) => {
        this.loading.set(false);
        const detail =
          err?.error?.message ||
          err?.error?.detail ||
          'Unable to login. Check credentials and API availability.';
        this.error.set(detail);
      }
    });
  }
}
