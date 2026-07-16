import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { LoginRequest, LoginResponse } from '../models/task.model';

const CREDENTIALS_KEY = 'softone.basicAuth';
const USER_KEY = 'softone.username';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly username = signal<string | null>(sessionStorage.getItem(USER_KEY));

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${environment.apiUrl}/auth/login`, request)
      .pipe(
        tap((response) => {
          if (response.success) {
            const token = btoa(`${request.username}:${request.password}`);
            sessionStorage.setItem(CREDENTIALS_KEY, token);
            sessionStorage.setItem(USER_KEY, response.username);
            this.username.set(response.username);
          }
        })
      );
  }

  logout(): void {
    sessionStorage.removeItem(CREDENTIALS_KEY);
    sessionStorage.removeItem(USER_KEY);
    this.username.set(null);
    this.router.navigate(['/login']);
  }

  isAuthenticated(): boolean {
    return !!sessionStorage.getItem(CREDENTIALS_KEY);
  }

  getAuthorizationHeader(): string | null {
    const token = sessionStorage.getItem(CREDENTIALS_KEY);
    return token ? `Basic ${token}` : null;
  }
}
