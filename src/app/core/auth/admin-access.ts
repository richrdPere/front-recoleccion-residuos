export type RolesEntrada =
  readonly (string | { nombre: string })[];

export const ROLES_PANEL = [
  'SUPER_ADMIN',
  'ADMIN',
  'SUPERVISOR',
  'OPERADOR',
] as const;

const ROLES_GESTION = [
  'SUPER_ADMIN',
  'ADMIN',
  'SUPERVISOR',
] as const;

const ROLES_DASHBOARD = [
  'SUPER_ADMIN',
  'ADMIN',
] as const;

export const PERMISOS_ADMIN:
  Readonly<Record<string, readonly string[]>> = {

  dashboard: ROLES_DASHBOARD,

  monitoreo: ROLES_PANEL,
  programaciones: ROLES_PANEL,
  recorridos: ROLES_PANEL,
  recolecciones: ROLES_PANEL,
  incidencias: ROLES_PANEL,
  rutas: ROLES_PANEL,
  vehiculos: ROLES_PANEL,
  mantenimientos: ROLES_PANEL,
  notificaciones: ROLES_PANEL,

  zonas: ROLES_GESTION,
  personal: ROLES_GESTION,
  ciudadanos: ROLES_GESTION,
  'codigos-qr': ROLES_GESTION,
  reportes: ROLES_GESTION,
  'reportes-ciudadanos': ROLES_GESTION,
  usuarios: ROLES_GESTION,
  auditoria: ROLES_GESTION,
  'diagnostico-notificaciones': ROLES_GESTION,
};

export function normalizarRoles(
  roles: RolesEntrada,
): Set<string> {
  return new Set(
    roles
      .map(rol =>
        String(
          typeof rol === 'string'
            ? rol
            : rol?.nombre ?? '',
        ).trim().toUpperCase(),
      )
      .filter(Boolean),
  );
}

export function tieneAlgunoDeLosRoles(
  roles: RolesEntrada,
  permitidos: readonly string[],
): boolean {
  const actuales = normalizarRoles(roles);

  // Tener cualquiera de los roles autorizados es suficiente.
  return permitidos.some(rol =>
    actuales.has(rol.trim().toUpperCase()),
  );
}

export function inicioSegunRoles(
  roles: RolesEntrada,
): string {
  if (tieneAlgunoDeLosRoles(roles, ROLES_DASHBOARD)) {
    return '/admin/dashboard';
  }

  if (
    tieneAlgunoDeLosRoles(
      roles,
      ['SUPERVISOR', 'OPERADOR'],
    )
  ) {
    return '/admin/monitoreo';
  }

  return '/publico';
}

export function puedeVerModuloAdmin(
  roles: RolesEntrada,
  ruta: string,
): boolean {
  const partes = ruta
    .split(/[?#]/)[0]
    .split('/')
    .filter(Boolean);

  if (partes[0] !== 'admin') return false;

  const modulo = partes[1] ?? '';

  if (
    !Object.prototype.hasOwnProperty.call(
      PERMISOS_ADMIN,
      modulo,
    )
  ) {
    return false;
  }

  return tieneAlgunoDeLosRoles(
    roles,
    PERMISOS_ADMIN[modulo],
  );
}
