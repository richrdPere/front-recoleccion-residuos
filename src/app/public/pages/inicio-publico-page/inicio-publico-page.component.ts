import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import * as QRCode from 'qrcode';

@Component({
  selector: 'app-inicio-publico-page',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inicio-publico-page.component.html',
})
export class InicioPublicoPageComponent implements OnInit {

  readonly apkUrl =
    'https://municalca.gob.pe/style/app-release.apk';

  qrApkDataUrl = '';
  generandoQr = false;
  errorQr = '';

  private readonly qrChangeDetector = inject(ChangeDetectorRef);
  private readonly qrDestroyRef = inject(DestroyRef);

  async generarQrApk(): Promise<void> {
    if (this.generandoQr) return;

    this.generandoQr = true;
    this.errorQr = '';
    this.qrApkDataUrl = '';

    this.qrChangeDetector.markForCheck();

    try {
      const imagen = await QRCode.toDataURL(this.apkUrl, {
        type: 'image/png',
        width: 320,
        margin: 4,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#0f172aff',
          light: '#ffffffff',
        },
      });

      if (this.qrDestroyRef.destroyed) return;

      this.qrApkDataUrl = imagen;
    } catch (error) {
      if (this.qrDestroyRef.destroyed) return;

      this.errorQr =
        'No se pudo generar el código QR. Usa el botón de descarga.';

      console.error('[inicio-publico:qr-apk]', error);
    } finally {
      if (!this.qrDestroyRef.destroyed) {
        this.generandoQr = false;
        this.qrChangeDetector.markForCheck();
      }
    }
  }

  ngOnInit(): void {
    void this.generarQrApk();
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
