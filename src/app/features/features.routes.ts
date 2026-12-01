import { Component, OnInit, inject } from '@angular/core';
import { Route, Routes, Router } from '@angular/router';
import { roleGuard } from '../core/guards/role.guard';

// Roles
import {
  PERMISOS_ADMIN,
  ROLES_PANEL,
  inicioSegunRoles,
} from '../core/auth/admin-access';

// Services
import { AuthService } from './auth/services/auth.service';

// Componente
import { AdminLayoutComponent } from '../layouts/admin-layout/admin-layout.component';


// Entrada a /admin según los roles de la sesión.
// Se ejecuta después de las comprobaciones de los guards.
@Component({
  standalone: true,
  template: `
    <p class="p-6 text-sm text-base-content/60" role="status">
      Abriendo tu panel…
    </p>
  `,
})
export class AdminInicioComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  ngOnInit(): void {
    void this.router.navigateByUrl(
      inicioSegunRoles(this.auth.getCurrentRoles()),
      { replaceUrl: true },
    );
  }
}

// Todas las rutas obtienen sus permisos de la misma matriz.
function modulo(
  path: string,
  loadComponent: NonNullable<Route['loadComponent']>,
): Route {
  const nombreModulo = path.split('/')[0];
  const roles = PERMISOS_ADMIN[nombreModulo];

  if (!roles) {
    throw new Error(
      `No hay permisos configurados para: ${path}`,
    );
  }

  return {
    path,
    pathMatch: 'full',
    loadComponent,
    data: {
      roles: [...roles],
    },
  };
}

// **************************************************************
// RUTAS
// **************************************************************
export const adminFeatureRoutes: Routes = [
  {
    path: '',
    component: AdminLayoutComponent,

    canActivate: [roleGuard],
    canActivateChild: [roleGuard],

    data: {
      roles: [...ROLES_PANEL],
    },

    children: [
      {
        path: '',
        pathMatch: 'full',
        component: AdminInicioComponent,

        data: {
          roles: [...ROLES_PANEL],
        },
      },

      // Auditoria
      modulo(
        'auditoria',
        () => import(
          './auditoria/pages/auditoria-page/auditoria-page.component'
        ).then(m => m.AuditoriaPageComponent),
      ),

      // Ciudadanos
      modulo(
        'ciudadanos',
        () => import(
          './ciudadanos/pages/ciudadanos-page/ciudadanos-page.component'
        ).then(m => m.CiudadanosPageComponent),
      ),

      // Codigos QR
      modulo(
        'codigos-qr',
        () => import(
          './codigos-qr/pages/codigos-qr-page/codigos-qr-page.component'
        ).then(m => m.CodigosQrPageComponent),
      ),

      // Dashboard
      modulo(
        'dashboard',
        () => import(
          './dashboard/pages/dashboard-page/dashboard-page.component'
        ).then(m => m.DashboardPageComponent),
      ),

      // Incidencias
      modulo(
        'incidencias',
        () => import(
          './incidencias/pages/incidencias-page/incidencias-page.component'
        ).then(m => m.IncidenciasPageComponent),
      ),

      // Mantenimientos
      modulo(
        'mantenimientos',
        () => import(
          './mantenimientos/pages/mantenimientos-page/mantenimientos-page.component'
        ).then(m => m.MantenimientosPageComponent),
      ),

      modulo(
        'mantenimientos/:vehiculoId',
        () => import(
          './mantenimientos/pages/components/mantenimiento-listado/mantenimiento-listado.component'
        ).then(m => m.MantenimientoListadoComponent),
      ),

      // Monitoreo
      modulo(
        'monitoreo',
        () => import(
          './monitoreo/pages/monitoreo-page/monitoreo-page.component'
        ).then(m => m.MonitoreoPageComponent),
      ),

      // Notificaciones
      modulo(
        'notificaciones',
        () => import(
          './notificaciones/pages/notificaciones-page/notificaciones-page.component'
        ).then(m => m.NotificacionesPageComponent),
      ),

      // Personal
      modulo(
        'personal',
        () => import(
          './personal/pages/personal-page/personal-page.component'
        ).then(m => m.PersonalPageComponent),
      ),

      // Programaciones
      modulo(
        'programaciones',
        () => import(
          './programaciones/pages/programaciones-page/programaciones-page.component'
        ).then(m => m.ProgramacionesPageComponent),
      ),

      // Recolecciones
      modulo(
        'recolecciones',
        () => import(
          './recolecciones/pages/recolecciones-page/recolecciones-page.component'
        ).then(m => m.RecoleccionesPageComponent),
      ),

      // Rcorridos
      modulo(
        'recorridos',
        () => import(
          './recorridos/pages/recorridos-page/recorridos-page.component'
        ).then(m => m.RecorridosPageComponent),
      ),

      // Reportes
      modulo(
        'reportes',
        () => import(
          './reportes/pages/reportes-page/reportes-page.component'
        ).then(m => m.ReportesPageComponent),
      ),

      // Reportes ciudadano
      modulo(
        'reportes-ciudadanos',
        () => import(
          './reportes-ciudadanos/pages/reportes-ciudadanos-page/reportes-ciudadanos-page.component'
        ).then(m => m.ReportesCiudadanosPageComponent),
      ),

      // Rutas
      modulo(
        'rutas',
        () => import(
          './rutas/pages/rutas-page/rutas-page.component'
        ).then(m => m.RutasPageComponent),
      ),

      modulo(
        'rutas/:zonaId',
        () => import(
          './rutas/pages/ruta-listado/ruta-listado.component'
        ).then(m => m.RutaListadoComponent),
      ),

      // Usuarios
      modulo(
        'usuarios',
        () => import(
          './usuarios/pages/usuarios-page/usuarios-page.component'
        ).then(m => m.UsuariosPageComponent),
      ),

      // Vehiculos
      modulo(
        'vehiculos',
        () => import(
          './vehiculos/pages/vehiculos-page/vehiculos-page.component'
        ).then(m => m.VehiculosPageComponent),
      ),

      // Zonas
      modulo(
        'zonas',
        () => import(
          './zonas/pages/zonas-page/zonas-page.component'
        ).then(m => m.ZonasPageComponent),
      ),

      // Diagnostico notificaciones
      modulo(
        'diagnostico-notificaciones',
        () => import(
          './notificaciones/pages/diagnostico-notificaciones-page/diagnostico-notificaciones-page.component'
        ).then(m => m.DiagnosticoNotificacionesPageComponent),
      ),
    ],
  },
];

// export const adminFeatureRoutes: Routes = [
//   {
//     path: '',
//     component: AdminLayoutComponent,
//     canActivate: [roleGuard],
//     canActivateChild: [roleGuard],
//     data: {
//       roles: [...ROLES_PANEL],
//     },
//     children: [

//       // *****************************************************
//       // RUTAS ADMIN FEATURE
//       // *****************************************************

//       // Auditoria
//       {
//         path: 'auditoria',
//         canActivate: [roleGuard],
//         data: {
//           roles: [...ROLES_PANEL],
//         },
//         loadComponent: () =>
//           import('./auditoria/pages/auditoria-page/auditoria-page.component').then(
//             (m) => m.AuditoriaPageComponent,
//           ),
//       },

//       // Ciudadanos
//       {
//         path: 'ciudadanos',
//         canActivate: [roleGuard],
//         data: { roles: ['SUPER_ADMIN', 'ADMIN', 'SUPERVISOR'] },
//         loadComponent: () =>
//           import('./ciudadanos/pages/ciudadanos-page/ciudadanos-page.component').then(
//             (m) => m.CiudadanosPageComponent,
//           ),
//       },

//       // Codigos QR
//       {
//         path: 'codigos-qr',
//         canActivate: [roleGuard],
//         data: { roles: ['SUPER_ADMIN', 'ADMIN', 'SUPERVISOR'] },
//         loadComponent: () =>
//           import('./codigos-qr/pages/codigos-qr-page/codigos-qr-page.component').then(
//             (m) => m.CodigosQrPageComponent,
//           ),
//       },

//       // Dashboard
//       {
//         path: 'dashboard',
//         canActivate: [roleGuard],
//         data: { roles: ['SUPER_ADMIN', 'ADMIN'] },
//         loadComponent: () => import('./dashboard/pages/dashboard-page/dashboard-page.component').then(
//           (m) => m.DashboardPageComponent
//         ),
//       },

//       // Incidencias
//       {
//         path: 'incidencias',
//         canActivate: [roleGuard],
//         data: { roles: ['SUPER_ADMIN', 'ADMIN', 'SUPERVISOR'] },
//         loadComponent: () =>
//           import('./incidencias/pages/incidencias-page/incidencias-page.component').then(
//             (m) => m.IncidenciasPageComponent,
//           ),
//       },

//       // Mantenimientos
//       {
//         path: 'mantenimientos',
//         canActivate: [roleGuard],
//         data: { roles: ['SUPER_ADMIN', 'ADMIN', 'SUPERVISOR'] },
//         loadComponent: () =>
//           import('./mantenimientos/pages/mantenimientos-page/mantenimientos-page.component').then(
//             (m) => m.MantenimientosPageComponent,
//           ),
//       },

//       {
//         path: 'mantenimientos/:vehiculoId',
//         canActivate: [roleGuard],
//         loadComponent: () =>
//           import('./mantenimientos/pages/components/mantenimiento-listado/mantenimiento-listado.component')
//             .then(m => m.MantenimientoListadoComponent),
//         data: {
//           roles: ['SUPER_ADMIN', 'ADMIN', 'OPERADOR', 'SUPERVISOR']
//         }
//       },

//       // Monitoreo
//       {
//         path: 'monitoreo',
//         canActivate: [roleGuard],
//         data: { roles: ['SUPER_ADMIN', 'ADMIN', 'SUPERVISOR', 'OPERADOR'] },
//         loadComponent: () =>
//           import('./monitoreo/pages/monitoreo-page/monitoreo-page.component').then(
//             (m) => m.MonitoreoPageComponent,
//           ),
//       },

//       // Notificaciones
//       {
//         path: 'notificaciones',
//         canActivate: [roleGuard],
//         data: { roles: ['SUPER_ADMIN', 'ADMIN', 'SUPERVISOR', 'OPERADOR'] },
//         loadComponent: () =>
//           import('./notificaciones/pages/notificaciones-page/notificaciones-page.component').then(
//             (m) => m.NotificacionesPageComponent,
//           ),
//       },

//       // Personal
//       {
//         path: 'personal',
//         canActivate: [roleGuard],
//         data: { roles: ['SUPER_ADMIN', 'ADMIN', 'SUPERVISOR'] },
//         loadComponent: () =>
//           import('./personal/pages/personal-page/personal-page.component').then(
//             (m) => m.PersonalPageComponent,
//           ),
//       },

//       // Programaciones
//       {
//         path: 'programaciones',
//         canActivate: [roleGuard],
//         data: { roles: ['SUPER_ADMIN', 'ADMIN', 'SUPERVISOR'] },
//         loadComponent: () =>
//           import('./programaciones/pages/programaciones-page/programaciones-page.component').then(
//             (m) => m.ProgramacionesPageComponent,
//           ),
//       },

//       // Recolecciones
//       {
//         path: 'recolecciones',
//         canActivate: [roleGuard],
//         data: { roles: ['SUPER_ADMIN', 'ADMIN', 'SUPERVISOR'] },
//         loadComponent: () =>
//           import('./recolecciones/pages/recolecciones-page/recolecciones-page.component').then(
//             (m) => m.RecoleccionesPageComponent,
//           ),
//       },

//       // Recorridos
//       {
//         path: 'recorridos',
//         canActivate: [roleGuard],
//         data: { roles: ['SUPER_ADMIN', 'ADMIN', 'SUPERVISOR'] },
//         loadComponent: () =>
//           import('./recorridos/pages/recorridos-page/recorridos-page.component').then(
//             (m) => m.RecorridosPageComponent,
//           ),
//       },

//       // Reportes
//       {
//         path: 'reportes',
//         canActivate: [roleGuard],
//         data: { roles: ['SUPER_ADMIN', 'ADMIN', 'SUPERVISOR'] },
//         loadComponent: () =>
//           import('./reportes/pages/reportes-page/reportes-page.component').then(
//             (m) => m.ReportesPageComponent,
//           ),
//       },

//       // Reportes ciudadanos
//       {
//         path: 'reportes-ciudadanos',
//         canActivate: [roleGuard],
//         data: { roles: ['SUPER_ADMIN', 'ADMIN', 'SUPERVISOR'] },
//         loadComponent: () =>
//           import('./reportes-ciudadanos/pages/reportes-ciudadanos-page/reportes-ciudadanos-page.component').then(
//             (m) => m.ReportesCiudadanosPageComponent,
//           ),
//       },

//       // Rutas
//       {
//         path: 'rutas',
//         canActivate: [roleGuard],
//         data: { roles: ['SUPER_ADMIN', 'ADMIN', 'SUPERVISOR'] },
//         loadComponent: () =>
//           import('./rutas/pages/rutas-page/rutas-page.component').then(
//             (m) => m.RutasPageComponent,
//           ),
//       },

//       {
//         path: 'rutas/:zonaId',
//         canActivate: [roleGuard],
//         loadComponent: () =>
//           import('./rutas/pages/ruta-listado/ruta-listado.component')
//             .then(m => m.RutaListadoComponent),
//         data: {
//           roles: ['ADMIN', 'OPERADOR', 'SUPERVISOR']
//         }
//       },

//       // Usuarios
//       {
//         path: 'usuarios',
//         canActivate: [roleGuard],
//         data: { roles: ['SUPER_ADMIN', 'ADMIN', 'SUPERVISOR'] },
//         loadComponent: () =>
//           import('./usuarios/pages/usuarios-page/usuarios-page.component').then(
//             (m) => m.UsuariosPageComponent,
//           ),
//       },

//       // Vehiculos
//       {
//         path: 'vehiculos',
//         canActivate: [roleGuard],
//         data: { roles: ['SUPER_ADMIN', 'ADMIN', 'SUPERVISOR', 'OPERADOR'] },
//         loadComponent: () =>
//           import('./vehiculos/pages/vehiculos-page/vehiculos-page.component').then(
//             (m) => m.VehiculosPageComponent,
//           ),
//       },

//       // Zonas
//       {
//         path: 'zonas',
//         canActivate: [roleGuard],
//         data: { roles: ['SUPER_ADMIN', 'ADMIN', 'SUPERVISOR'] },
//         loadComponent: () =>
//           import('./zonas/pages/zonas-page/zonas-page.component').then(
//             (m) => m.ZonasPageComponent,
//           ),
//       },


//       // Diagnostico notificaciones
//       {
//         path: 'diagnostico-notificaciones',
//         canActivate: [roleGuard],
//         data: {
//           roles: [
//             'SUPER_ADMIN',
//             'ADMIN',
//             'SUPERVISOR',
//           ],
//         },

//         loadComponent: () =>
//           import('./notificaciones/pages/diagnostico-notificaciones-page/diagnostico-notificaciones-page.component').then(
//             (m) => m.DiagnosticoNotificacionesPageComponent,
//           ),
//       },

//       // *****************************************************
//       // REDIRECCIÓN INTERNA
//       // *****************************************************
//       {
//         path: '',
//         pathMatch: 'full',
//         redirectTo: 'dashboard',
//       },
//     ]
//   }
// ];


export default adminFeatureRoutes;
