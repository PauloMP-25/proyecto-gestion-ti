import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class TokenStorageService {
  private readonly TOKEN_KEY = 'hsmsi_auth_token';
  private readonly REFRESH_TOKEN_KEY = 'hsmsi_auth_refresh_token';
  private readonly USER_KEY = 'hsmsi_auth_user';
  private readonly CREDENTIALS_KEY = 'hsmsi_saved_credentials';

  guardarToken(token: string): void {
    if (this.esNavegador()) {
      localStorage.setItem(this.TOKEN_KEY, token);
    }
  }

  obtenerToken(): string | null {
    if (this.esNavegador()) {
      return localStorage.getItem(this.TOKEN_KEY);
    }
    return null;
  }

  eliminarToken(): void {
    if (this.esNavegador()) {
      localStorage.removeItem(this.TOKEN_KEY);
    }
  }

  guardarRefreshToken(refreshToken: string): void {
    if (this.esNavegador()) {
      localStorage.setItem(this.REFRESH_TOKEN_KEY, refreshToken);
    }
  }

  obtenerRefreshToken(): string | null {
    if (this.esNavegador()) {
      return localStorage.getItem(this.REFRESH_TOKEN_KEY);
    }
    return null;
  }

  eliminarRefreshToken(): void {
    if (this.esNavegador()) {
      localStorage.removeItem(this.REFRESH_TOKEN_KEY);
    }
  }

  guardarCredencialesRecordadas(usuario: string, contrasena: string): void {
    if (this.esNavegador()) {
      const data = JSON.stringify({ usuario, contrasena });
      localStorage.setItem(this.CREDENTIALS_KEY, data);
    }
  }

  obtenerCredencialesRecordadas(): { usuario: string; contrasena: string } | null {
    if (this.esNavegador()) {
      const data = localStorage.getItem(this.CREDENTIALS_KEY);
      if (data) {
        try {
          return JSON.parse(data);
        } catch {
          return null;
        }
      }
    }
    return null;
  }

  limpiarCredencialesRecordadas(): void {
    if (this.esNavegador()) {
      localStorage.removeItem(this.CREDENTIALS_KEY);
    }
  }

  guardarUsuario(usuario: unknown): void {
    if (this.esNavegador()) {
      localStorage.setItem(this.USER_KEY, JSON.stringify(usuario));
    }
  }

  obtenerUsuario<T>(): T | null {
    if (this.esNavegador()) {
      const data = localStorage.getItem(this.USER_KEY);
      if (data) {
        try {
          return JSON.parse(data) as T;
        } catch {
          return null;
        }
      }
    }
    return null;
  }

  limpiar(): void {
    if (this.esNavegador()) {
      localStorage.removeItem(this.TOKEN_KEY);
      localStorage.removeItem(this.REFRESH_TOKEN_KEY);
      localStorage.removeItem(this.USER_KEY);
    }
  }

  private esNavegador(): boolean {
    return typeof window !== 'undefined' && typeof localStorage !== 'undefined';
  }
}
