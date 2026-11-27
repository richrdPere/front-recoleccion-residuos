import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-inicio-publico-page',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inicio-publico-page.component.html',
})
export class InicioPublicoPageComponent implements OnInit {

  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly navegador = isPlatformBrowser(inject(PLATFORM_ID));

  readonly apkUrl = 'http://municalca.gob.pe/style/app-release.apk';

  qrApkDataUrl: string | null = null;

  generandoQr = false;
  errorQr = '';

  ngOnInit(): void {
    if (this.navegador) {
      void this.generarQrApk();
    }
  }

  async generarQrApk(): Promise<void> {
    if (
      !this.navegador ||
      this.generandoQr ||
      this.destroyRef.destroyed
    ) {
      return;
    }

    this.generandoQr = true;
    this.errorQr = '';

    this.cdr.markForCheck();

    try {
      const QRCode = await import('qrcode');

      const imagen = await QRCode.toDataURL(
        this.apkUrl,
        {
          errorCorrectionLevel: 'M',

          width: 320,

          // Mantener el margen blanco para facilitar la lectura.
          margin: 4,

          color: {
            dark: '#000000',
            light: '#ffffff',
          },
        },
      );

      if (!this.destroyRef.destroyed) {
        this.qrApkDataUrl = imagen;
      }
    } catch {
      if (!this.destroyRef.destroyed) {
        this.errorQr =
          'No se pudo generar el código QR. ' +
          'Puedes utilizar el botón de descarga.';
      }
    } finally {
      if (!this.destroyRef.destroyed) {
        this.generandoQr = false;

        this.cdr.markForCheck();
      }
    }
  }

  // ACCESOS
  readonly accesos = [
    {
      titulo: 'Mi sector',
      descripcion: 'Consulta la información de las rutas de tu sector.',
      icono: 'fa-solid fa-location-dot',
      ruta: '/consulta',
    },
    {
      titulo: 'Cronogramas',
      descripcion: 'Diferencia los horarios habituales y los servicios programados.',
      icono: 'fa-regular fa-calendar',
      ruta: '/cronogramas',
    },
    {
      titulo: 'Seguimiento',
      descripcion: 'Revisa el estado del recorrido y la disponibilidad del mapa.',
      icono: 'fa-solid fa-truck',
      ruta: '/rutas',
    },
    {
      titulo: 'Reportar un problema',
      descripcion: 'Prepara un reporte relacionado con el servicio de recolección.',
      icono: 'fa-solid fa-comment-dots',
      ruta: '/reportar',
    },
  ];
}
