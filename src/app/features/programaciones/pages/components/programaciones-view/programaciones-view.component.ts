import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges } from '@angular/core';
import { finalize, Subscription } from 'rxjs';

// Service
import { ProgramacionesService } from 'src/app/features/programaciones/services/programaciones.service';

// Interface
import { ProgramacionDetalleData } from '../../../interfaces/programaciones/get-programacion-by-id.interface';

// Componentes
import { MapaBaseComponent, PuntoOperativoMapa } from 'src/app/shared/components/mapa-base/mapa-base.component';

@Component({
  selector: 'programaciones-view',
  standalone: true,
  imports: [CommonModule, MapaBaseComponent],
  templateUrl: './programaciones-view.component.html',
  styles: ``,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProgramacionesViewComponent implements OnChanges, OnDestroy {

  // ============================================================
  // INPUTS / OUTPUTS
  // ============================================================

  @Input() mostrarModal = false;
  @Input() programacion_id: number | null = null;

  @Output() modalCerrado = new EventEmitter<void>();

  // ============================================================
  // ESTADO
  // ============================================================

  programacion: ProgramacionDetalleData | null = null;

  loading = false;
  errorCarga: string | null = null;

  modalWidthClass = 'max-w-6xl';

  private cargaSubscription?: Subscription;
  private destruido = false;

  constructor(
    private readonly programacionesService: ProgramacionesService,
    private readonly cdr: ChangeDetectorRef,
  ) { }

  // ============================================================
  // MAPA
  // ============================================================
  coordenadasRutaMapa: [number, number][] = [];
  puntosRutaMapa: PuntoOperativoMapa[] = [];
  errorMapa: string | null = null;

  get cantidadPuntosRecoleccion(): number {
    return this.puntosRutaMapa.filter(
      punto => punto.tipo_punto === 'RECOLECCION',
    ).length;
  }

  private prepararMapa(): void {
    this.coordenadasRutaMapa = [];
    this.puntosRutaMapa = [];
    this.errorMapa = null;

    const version = this.programacion?.version_ruta;
    if (!version) return;

    const geometria = version.geometria_geojson;

    if (
      geometria?.type === 'LineString' &&
      Array.isArray(geometria.coordinates) &&
      geometria.coordinates.length >= 2 &&
      geometria.coordinates.every(
        coordenada =>
          Array.isArray(coordenada) &&
          this.coordenadaValida(coordenada[0], coordenada[1]),
      )
    ) {
      this.coordenadasRutaMapa = geometria.coordinates.map(
        coordenada => [
          Number(coordenada[0]),
          Number(coordenada[1]),
        ] as [number, number],
      );
    }

    for (const punto of version.puntos ?? []) {
      if (
        !punto.estado ||
        punto.deleted_at ||
        !this.coordenadaValida(punto.longitud, punto.latitud)
      ) {
        continue;
      }

      const tipo = punto.tipo_punto;

      if (
        tipo !== 'INICIO' &&
        tipo !== 'RECOLECCION' &&
        tipo !== 'DESCARGA' &&
        tipo !== 'FINAL' &&
        tipo !== 'REFERENCIA'
      ) {
        continue;
      }

      this.puntosRutaMapa.push({
        longitud: Number(punto.longitud),
        latitud: Number(punto.latitud),
        tipo_punto: tipo,
        orden: Number(punto.orden),
        nombre: punto.nombre,
      });
    }

    this.puntosRutaMapa.sort(
      (a, b) => (a.orden ?? 0) - (b.orden ?? 0),
    );
  }

  private coordenadaValida(
    longitud: unknown,
    latitud: unknown,
  ): boolean {
    if (
      longitud === null || longitud === undefined || longitud === '' ||
      latitud === null || latitud === undefined || latitud === ''
    ) {
      return false;
    }

    const lng = Number(longitud);
    const lat = Number(latitud);

    return (
      Number.isFinite(lng) &&
      Number.isFinite(lat) &&
      lng >= -180 && lng <= 180 &&
      lat >= -90 && lat <= 90
    );
  }

  formatearDuracion(
    valor: number | null | undefined,
  ): string {
    if (valor == null) return 'No registrada';

    const minutos = Number(valor);

    if (!Number.isSafeInteger(minutos) || minutos <= 0) {
      return 'No registrada';
    }

    const horas = Math.floor(minutos / 60);
    const restantes = minutos % 60;

    if (!horas) return `${restantes} min`;
    if (!restantes) return `${horas} h`;

    return `${horas} h ${restantes} min`;
  }

  // ============================================================
  // PESTAÑAS
  // ============================================================
  readonly pestanas = [
    {
      id: 'general',
      etiqueta: 'General',
      icono: 'fa-solid fa-calendar-days',
    },
    {
      id: 'recursos',
      etiqueta: 'Ruta y vehículo',
      icono: 'fa-solid fa-route',
    },
    {
      id: 'equipo',
      etiqueta: 'Equipo',
      icono: 'fa-solid fa-users',
    },
    // {
    //   id: 'registro',
    //   etiqueta: 'Registro',
    //   icono: 'fa-solid fa-clock',
    // },
  ] as const;

  pestanaActiva:
    | 'general'
    | 'recursos'
    | 'equipo'
    | 'registro' = 'general';

  navegarPestanas(
    event: KeyboardEvent,
    indiceActual: number,
  ): void {
    let nuevoIndice: number;

    switch (event.key) {
      case 'ArrowRight':
        nuevoIndice =
          (indiceActual + 1) % this.pestanas.length;
        break;

      case 'ArrowLeft':
        nuevoIndice =
          (indiceActual - 1 + this.pestanas.length) %
          this.pestanas.length;
        break;

      case 'Home':
        nuevoIndice = 0;
        break;

      case 'End':
        nuevoIndice = this.pestanas.length - 1;
        break;

      default:
        return;
    }

    event.preventDefault();

    this.pestanaActiva =
      this.pestanas[nuevoIndice].id;

    const boton =
      event.currentTarget as HTMLButtonElement;

    const botones =
      boton.parentElement
        ?.querySelectorAll<HTMLButtonElement>(
          '[role="tab"]',
        );

    botones?.[nuevoIndice]?.focus();
  }

  // ============================================================
  // CICLO DE VIDA
  // ============================================================

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.mostrarModal) {
      this.cancelarCarga();
      this.limpiarDatos();
      return;
    }

    if (changes['mostrarModal'] || changes['programacion_id']) {
      this.cargarDatosProgramacion();
    }
  }

  ngOnDestroy(): void {
    this.destruido = true;
    this.cancelarCarga();
  }

  // ============================================================
  // CARGAR INFORMACIÓN
  // ============================================================

  cargarDatosProgramacion(): void {
    this.cancelarCarga();
    this.limpiarDatos();

    if (!this.mostrarModal) {
      return;
    }

    const idProgramacion = this.programacion_id;

    if (
      idProgramacion === null ||
      !Number.isInteger(idProgramacion) ||
      idProgramacion <= 0
    ) {
      this.errorCarga = 'Selecciona una programación válida.';
      this.cdr.markForCheck();
      return;
    }

    this.loading = true;
    this.cdr.markForCheck();

    this.cargaSubscription = this.programacionesService
      .getProgramacionById(idProgramacion)
      .pipe(
        finalize(() => {
          this.loading = false;

          if (!this.destruido) {
            this.cdr.markForCheck();
          }
        }),
      )
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.errorCarga =
              response.message ||
              'No se pudo obtener la programación.';
          } else {
            this.programacion = response.data;
            this.prepararMapa();
          }

          this.cdr.markForCheck();
        },

        error: (error: unknown) => {
          this.programacion = null;
          this.errorCarga = this.obtenerMensajeError(error);
          this.cdr.markForCheck();
        },
      });
  }

  // ============================================================
  // HELPERS DE PRESENTACIÓN
  // ============================================================

  obtenerEstado(
    estado: string,
  ): { label: string; class: string } {
    const estados: Record<
      string,
      { label: string; class: string }
    > = {
      PROGRAMADA: {
        label: 'Programada',
        class: 'badge-info',
      },
      ASIGNADA: {
        label: 'Asignada',
        class: 'badge-primary',
      },
      ACEPTADA: {
        label: 'Aceptada',
        class: 'badge-success',
      },
      EN_CURSO: {
        label: 'En curso',
        class: 'badge-accent',
      },
      PAUSADA: {
        label: 'Pausada',
        class: 'badge-warning',
      },
      FINALIZADA: {
        label: 'Finalizada',
        class: 'badge-neutral',
      },
      CANCELADA: {
        label: 'Cancelada',
        class: 'badge-error',
      },
    };

    return estados[estado] ?? {
      label: estado,
      class: 'badge-neutral',
    };
  }

  obtenerTurno(turno: string): string {
    const turnos: Record<string, string> = {
      MANANA: 'Mañana',
      TARDE: 'Tarde',
      NOCHE: 'Noche',
      ROTATIVO: 'Rotativo',
    };

    return turnos[turno] ?? turno;
  }

  obtenerFuncion(funcion: string): string {
    const funciones: Record<string, string> = {
      CONDUCTOR: 'Conductor',
      RECOLECTOR: 'Recolector',
      SUPERVISOR: 'Supervisor',
    };

    return funciones[funcion] ?? funcion;
  }

  obtenerHora(hora: string | null | undefined): string {
    return hora ? hora.slice(0, 5) : 'No registrada';
  }

  obtenerNombre(
    nombres: string | null | undefined,
    apellidos: string | null | undefined,
  ): string {
    return [nombres, apellidos]
      .filter(Boolean)
      .join(' ')
      .trim() || 'Nombre no registrado';
  }

  // ============================================================
  // ERRORES
  // ============================================================

  private obtenerMensajeError(error: unknown): string {
    const detalle = error as {
      message?: unknown;
      error?: { message?: unknown };
    } | null;

    const mensaje =
      detalle?.error?.message ??
      detalle?.message;

    return typeof mensaje === 'string' && mensaje.trim()
      ? mensaje
      : 'Ocurrió un error al cargar la programación.';
  }

  // ============================================================
  // MODAL / LIMPIEZA
  // ============================================================

  cerrarModal(): void {
    this.cancelarCarga();
    this.limpiarDatos();

    // El padre controla mostrarModal.
    this.modalCerrado.emit();
    this.cdr.markForCheck();
  }

  private cancelarCarga(): void {
    this.cargaSubscription?.unsubscribe();
    this.cargaSubscription = undefined;
    this.loading = false;
  }

  private limpiarDatos(): void {
    this.programacion = null;
    this.errorCarga = null;
    this.pestanaActiva = 'general';

    this.coordenadasRutaMapa = [];
    this.puntosRutaMapa = [];
    this.errorMapa = null;
  }
}
