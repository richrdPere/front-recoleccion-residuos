import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, OnChanges, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';

// Services
import { RecoleccionesService } from '../../../services/recolecciones.service';

@Component({
  selector: 'recoleccion-evidencia-archivo',
  standalone: true,
  templateUrl: './evidencia-archivo.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvidenciaArchivoComponent implements OnChanges, OnDestroy {

  @Input() idRecoleccion: number | string | null = null;
  @Input() idEvidencia: number | string | null = null;
  @Input() nombre = '';

  url: string | null = null;

  esImagen = false;
  cargando = false;
  error: string | null = null;

  private consulta?: Subscription;

  constructor(
    private readonly api: RecoleccionesService,
    private readonly cdr: ChangeDetectorRef,
  ) { }

  ngOnChanges(): void {
    this.cargar();
  }

  cargar(): void {
    this.consulta?.unsubscribe();
    this.liberarUrl();

    this.error = null;
    this.esImagen = false;
    this.cargando = false;

    const idRecoleccion = String(
      this.idRecoleccion ?? '',
    );

    const idEvidencia = String(
      this.idEvidencia ?? '',
    );

    if (
      !/^[1-9]\d*$/.test(idRecoleccion) ||
      !/^[1-9]\d*$/.test(idEvidencia)
    ) {
      this.error = 'Identificador de evidencia no válido.';
      this.cdr.markForCheck();
      return;
    }

    this.cargando = true;

    this.consulta = this.api
      .getEvidenciaContenido(
        idRecoleccion,
        idEvidencia,
      )
      .subscribe({
        next: (archivo) => {
          this.cargando = false;

          const tiposPermitidos = [
            'image/jpeg',
            'image/png',
            'image/webp',
            'application/pdf',
          ];

          if (!tiposPermitidos.includes(archivo.type)) {
            this.error = 'Tipo de archivo no permitido.';
            this.cdr.markForCheck();
            return;
          }

          this.url = URL.createObjectURL(archivo);

          this.esImagen = archivo.type.startsWith(
            'image/',
          );

          this.cdr.markForCheck();
        },

        error: () => {
          this.cargando = false;

          this.error =
            'No se pudo obtener el archivo. ' +
            'Comprueba su disponibilidad y tus permisos.';

          this.cdr.markForCheck();
        },
      });
  }

  ngOnDestroy(): void {
    this.consulta?.unsubscribe();
    this.liberarUrl();
  }

  private liberarUrl(): void {
    if (this.url) {
      URL.revokeObjectURL(this.url);
      this.url = null;
    }
  }
}
