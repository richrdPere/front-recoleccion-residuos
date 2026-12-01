import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, of, timeout } from 'rxjs';

// Services
import { AuthService } from '../../../features/auth/services/auth.service';

// Core
import { inicioSegunRoles } from '../../../core/auth/admin-access';

@Component({
  selector: 'app-access-denied',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './access-denied.component.html',
  styles: ``,
})
export class AccessDeniedComponent {
  cerrandoSesion = false;

  constructor(
    private readonly router: Router,
    private readonly authService: AuthService,
    private readonly cdr: ChangeDetectorRef,
  ) { }

  volver(): void {
    // Evitar regresar a la misma ruta que produjo el 403.
    this.irAlInicio();
  }

  irAlInicio(): void {
    if (this.cerrandoSesion) return;

    const destino = this.authService.getCurrentUser()
      ? inicioSegunRoles(
        this.authService.getCurrentRoles(),
      )
      : '/auth/login';

    void this.router.navigateByUrl(
      destino,
      { replaceUrl: true },
    );
  }

  cerrarSesion(): void {
    if (this.cerrandoSesion) return;

    this.cerrandoSesion = true;
    this.cdr.markForCheck();

    this.authService.logout()
      .pipe(
        // Evitar una espera indefinida si falla la conexión.
        timeout({ first: 8000 }),

        catchError(() => of(null)),

        finalize(() => {
          // Garantizar la limpieza antes de abrir el login.
          if (
            this.authService.getCurrentUser() ||
            this.authService.getAccessToken()
          ) {
            this.authService.closeLocalSession();
          }

          this.cerrandoSesion = false;
          this.cdr.markForCheck();

          void this.router.navigateByUrl(
            '/auth/login',
            { replaceUrl: true },
          );
        }),
      )
      .subscribe();
  }
}
