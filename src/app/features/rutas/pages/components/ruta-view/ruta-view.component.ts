import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges } from '@angular/core';
import { finalize, Subscription } from 'rxjs';
import type { Polygon, MultiPolygon } from 'geojson';

// Service
import { RutasServices } from 'src/app/features/rutas/services/rutas.service';

// Interfaces
import { RutaDetalleData } from '../../../interfaces/rutas/update-ruta.interface';

interface CampoDetalle {
  clave: string;
  etiqueta: string;
  valor: string;
}

// Componentes
import { MapaBaseComponent, PuntoOperativoMapa } from 'src/app/shared/components/mapa-base/mapa-base.component';

@Component({
  selector: 'rutas-view',
  standalone: true,
  imports: [CommonModule, MapaBaseComponent,],
  templateUrl: './ruta-view.component.html',
  styles: ``,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RutasViewComponent implements OnChanges, OnDestroy {

  // ============================================================
  // INPUTS / OUTPUTS
  // ============================================================

  @Input() mostrarModal = false;
  @Input() ruta_id: number | null = null;

  @Output() modalCerrado = new EventEmitter<void>();

  // ============================================================
  // ESTADO
  // ============================================================

  ruta: RutaDetalleData | null = null;

  loading = false;
  errorCarga: string | null = null;

  modalWidthClass = 'max-w-6xl';

  camposZona: CampoDetalle[] = [];
  camposVersion: CampoDetalle[] = [];
  horariosDetalle: CampoDetalle[][] = [];

  private cargaSubscription?: Subscription;
  private destruido = false;

  constructor(
    private readonly rutasService: RutasServices,
    private readonly cdr: ChangeDetectorRef,
  ) { }

  // ============================================================
  // MAPA
  // ============================================================
  zonaVisualMapa: {
    nombre: string;
    color: string | null;
    poligono_geojson: Polygon | MultiPolygon | null;
  } | null = null;

  coordenadasVersionMapa: [number, number][] = [];
  puntosVersionMapa: PuntoOperativoMapa[] = [];

  errorMapaGeneral: string | null = null;
  errorMapaVersion: string | null = null;

  // ============================================================
  // PESTAÑAS
  // ============================================================
  readonly pestanas = [
    {
      id: 'general',
      etiqueta: 'General',
      icono: 'fa-solid fa-circle-info',
    },
    {
      id: 'version',
      etiqueta: 'Versión',
      icono: 'fa-solid fa-code-branch',
    },
    {
      id: 'puntos',
      etiqueta: 'Puntos',
      icono: 'fa-solid fa-location-dot',
    },
    {
      id: 'horarios',
      etiqueta: 'Horarios',
      icono: 'fa-solid fa-calendar-days',
    },
  ] as const;

  pestanaActiva:
    | 'general'
    | 'version'
    | 'puntos'
    | 'horarios' = 'general';

  // Navegación mediante flechas, Inicio y Fin.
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

  // Preparar mapa
  private prepararMapas(): void {
    this.errorMapaGeneral = null;
    this.errorMapaVersion = null;

    this.coordenadasVersionMapa = [];
    this.puntosVersionMapa = [];

    const zona = this.ruta?.zona;

    this.zonaVisualMapa = zona?.poligono_geojson
      ? {
        nombre: zona.nombre,
        color: zona.color,
        poligono_geojson: zona.poligono_geojson,
      }
      : null;

    const version = this.ruta?.version_vigente;
    const geometria = version?.geometria_geojson;

    if (
      geometria?.type === 'LineString' &&
      Array.isArray(geometria.coordinates) &&
      geometria.coordinates.length >= 2
    ) {
      const coordenadas = geometria.coordinates;

      const validas = coordenadas.every(
        (posicion) =>
          Array.isArray(posicion) &&
          posicion.length >= 2 &&
          Number.isFinite(posicion[0]) &&
          Number.isFinite(posicion[1]) &&
          Math.abs(posicion[0]) <= 180 &&
          Math.abs(posicion[1]) <= 90,
      );

      if (validas) {
        this.coordenadasVersionMapa = coordenadas.map(
          ([longitud, latitud]): [number, number] => [
            longitud,
            latitud,
          ],
        );
      }
    }

    this.puntosVersionMapa = (version?.puntos ?? [])
      .filter(
        (punto) =>
          punto.estado &&
          !punto.deleted_at &&
          punto.longitud !== null &&
          punto.latitud !== null &&
          String(punto.longitud).trim() !== '' &&
          String(punto.latitud).trim() !== '',
      )
      .map(
        (punto): PuntoOperativoMapa => ({
          longitud: Number(punto.longitud),
          latitud: Number(punto.latitud),
          tipo_punto: punto.tipo_punto,
          orden: punto.orden,
          nombre: punto.nombre,
        }),
      )
      .filter(
        (punto) =>
          Number.isFinite(punto.longitud) &&
          Number.isFinite(punto.latitud) &&
          Math.abs(punto.longitud) <= 180 &&
          Math.abs(punto.latitud) <= 90,
      );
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

    if (changes['mostrarModal'] || changes['ruta_id']) {
      this.cargarDatosRuta();
    }
  }

  ngOnDestroy(): void {
    this.destruido = true;
    this.cancelarCarga();
  }

  // ============================================================
  // CARGAR DETALLE
  // ============================================================

  cargarDatosRuta(): void {
    this.cancelarCarga();
    this.limpiarDatos();

    if (!this.mostrarModal) {
      return;
    }

    const idRuta = this.ruta_id;

    if (
      idRuta === null ||
      !Number.isInteger(idRuta) ||
      idRuta <= 0
    ) {
      this.errorCarga = 'Selecciona una ruta válida.';
      this.cdr.markForCheck();
      return;
    }

    this.loading = true;
    this.cdr.markForCheck();

    this.cargaSubscription = this.rutasService
      .getRutaById(idRuta)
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
            this.errorCarga = response.message || 'No se pudo obtener la información de la ruta.';

            this.cdr.markForCheck();
            return;
          }

          this.ruta = response.data;
          this.prepararMapas();

          this.camposZona = this.obtenerCampos(
            this.ruta.zona,
            ['poligono_geojson'],
          );

          this.camposVersion = this.obtenerCampos(
            this.ruta.version_vigente,
            ['puntos', 'geometria_geojson'],
          );

          this.horariosDetalle = (this.ruta.horarios ?? [])
            .map((horario) => this.obtenerCampos(horario));

          this.cdr.markForCheck();
        },

        error: (error: unknown) => {
          this.limpiarDatos();
          this.errorCarga = this.obtenerMensajeError(error);
          this.cdr.markForCheck();
        },
      });
  }

  // ============================================================
  // HELPERS DE PRESENTACIÓN
  // ============================================================

  getEstadoRuta(estado: string): {
    label: string;
    class: string;
  } {
    const estados: Record<string, { label: string; class: string }> = {
      BORRADOR: {
        label: 'Borrador',
        class: 'badge-warning',
      },
      ACTIVA: {
        label: 'Activa',
        class: 'badge-success',
      },
      INACTIVA: {
        label: 'Inactiva',
        class: 'badge-neutral',
      },
    };

    return estados[estado] ?? {
      label: estado,
      class: 'badge-neutral',
    };
  }

  obtenerTipoPunto(tipo: string): string {
    const etiquetas: Record<string, string> = {
      INICIO: 'Inicio',
      RECOLECCION: 'Recolección',
      DESCARGA: 'Descarga',
      FINAL: 'Final',
      REFERENCIA: 'Referencia',
    };

    return etiquetas[tipo] ?? tipo;
  }

  get colorRuta(): string {
    const color = this.ruta?.color;

    return color && /^#[0-9A-Fa-f]{6}$/.test(color)
      ? color
      : '#2563EB';
  }

  // ============================================================
  // CAMPOS DE ZONA, VERSIÓN Y HORARIOS
  // ============================================================

  private obtenerCampos(
    datos: unknown,
    excluir: string[] = [],
  ): CampoDetalle[] {
    if (!datos || typeof datos !== 'object' || Array.isArray(datos)) {
      return [];
    }

    return Object.entries(datos as Record<string, unknown>)
      .filter(([clave]) => !excluir.includes(clave))
      .map(([clave, valor]) => ({
        clave,
        etiqueta: this.obtenerEtiquetaCampo(clave),
        valor: this.formatearValor(valor),
      }));
  }

  private obtenerEtiquetaCampo(clave: string): string {
    const etiquetas: Record<string, string> = {
      id_zona: 'ID de la zona',
      id_ruta: 'ID de la ruta',
      id_ruta_version: 'ID de la versión',
      numero_version: 'Número de versión',
      distancia_estimada_km: 'Distancia estimada (km)',
      duracion_estimada_min: 'Duración estimada (min)',
      vigente: 'Versión vigente',
      estado: 'Registro activo',
      created_at: 'Fecha de creación',
      updated_at: 'Fecha de actualización',
      deleted_at: 'Fecha de eliminación',
    };

    if (etiquetas[clave]) {
      return etiquetas[clave];
    }

    const texto = clave.replace(/_/g, ' ');

    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  private formatearValor(valor: unknown): string {
    if (valor === null || valor === undefined || valor === '') {
      return 'No registrado';
    }

    if (typeof valor === 'boolean') {
      return valor ? 'Sí' : 'No';
    }

    if (Array.isArray(valor)) {
      return valor.length
        ? valor.map((item) => this.formatearValor(item)).join(', ')
        : 'Sin datos';
    }

    if (typeof valor === 'object') {
      return Object.entries(valor as Record<string, unknown>)
        .map(([clave, value]) =>
          `${this.obtenerEtiquetaCampo(clave)}: ${this.formatearValor(value)}`,
        )
        .join(' · ');
    }

    return String(valor);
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
      : 'Ocurrió un error al cargar la información de la ruta.';
  }

  // ============================================================
  // MODAL / LIMPIEZA
  // ============================================================

  cerrarModal(): void {
    this.cancelarCarga();
    this.limpiarDatos();
    this.modalCerrado.emit();
    this.cdr.markForCheck();
  }

  private cancelarCarga(): void {
    this.cargaSubscription?.unsubscribe();
    this.cargaSubscription = undefined;
    this.loading = false;
  }

  private limpiarDatos(): void {
    this.ruta = null;
    this.errorCarga = null;

    this.camposZona = [];
    this.camposVersion = [];
    this.horariosDetalle = [];

    this.zonaVisualMapa = null;
    this.coordenadasVersionMapa = [];
    this.puntosVersionMapa = [];

    this.errorMapaGeneral = null;
    this.errorMapaVersion = null;

    this.pestanaActiva = 'general';
  }
}
