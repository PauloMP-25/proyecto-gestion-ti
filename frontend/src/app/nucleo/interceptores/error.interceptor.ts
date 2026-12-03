import { inject } from '@angular/core';
import { HttpBackend, HttpClient, HttpInterceptorFn } from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { NotificacionService } from '../servicios/notificacion.service';
import { LoggerService } from '../servicios/logger.service';
import { TokenStorageService } from '../auth/token-storage.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notificacion = inject(NotificacionService);
  const logger = inject(LoggerService);
  const router = inject(Router);
  const tokenStorage = inject(TokenStorageService);
  const httpBackend = inject(HttpBackend);

  return next(req).pipe(
    catchError(err => {
      logger.error(`Error HTTP en ${req.method} ${req.url}`, err);

      const esRutaAuth = req.url.includes('/auth/login') || req.url.includes('/auth/refresh');
      if (err.status === 401 && !esRutaAuth) {
        const refreshToken = tokenStorage.obtenerRefreshToken();
        if (refreshToken) {
          const authHttp = new HttpClient(httpBackend);
          return authHttp.post<{ token: string; refreshToken?: string }>('/api/auth/refresh', { refreshToken }).pipe(
            switchMap(res => {
              tokenStorage.guardarToken(res.token);
              if (res.refreshToken) {
                tokenStorage.guardarRefreshToken(res.refreshToken);
              }
              const reintentoReq = req.clone({
                setHeaders: { Authorization: `Bearer ${res.token}` },
              });
              return next(reintentoReq);
            }),
            catchError(refreshErr => {
              tokenStorage.limpiar();
              notificacion.error('Tu sesión ha expirado. Por favor, ingresa nuevamente.');
              router.navigate(['/auth/login']);
              return throwError(() => refreshErr);
            })
          );
        }

        tokenStorage.limpiar();
        notificacion.error('Tu sesión ha expirado por inactividad. Por favor, ingresa nuevamente.');
        router.navigate(['/auth/login']);
        return throwError(() => err);
      }

      // Las vistas de detalle ya renderizan su propia pantalla en GET 404,
      // y las vistas de autenticación/cambio de clave muestran su error inline
      const esFormularioAuth =
        req.url.includes('/auth/login') ||
        req.url.includes('/auth/cambiar-contrasena') ||
        req.url.includes('/cuenta/contrasena');
      if (!(req.method === 'GET' && err.status === 404) && !esFormularioAuth) {
        notificacion.mostrarError(err);
      }
      return throwError(() => err);
    })
  );
};