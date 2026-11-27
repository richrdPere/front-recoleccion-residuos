import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, firstValueFrom, timeout } from 'rxjs';
import { getApps, initializeApp } from 'firebase/app';
import { Messaging, deleteToken, getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import { firebaseVapidKey, firebaseWebConfig } from 'src/app/core/firebase/firebase-web.config';
import { environment } from 'src/environments/environment';

interface ReferenciaRegistro {
  id_suscripcion: string;
  clave_registro: string;
  habilitado: boolean;
}

interface EstadoAlertasWeb {
  registrado: boolean;
  activo: boolean;
  ocupado: boolean;
  mensaje: string;
  error: string;
}

@Injectable({
  providedIn: 'root',
})
export class AlertasWebService {
  private readonly http = inject(HttpClient);

  private readonly navegador = isPlatformBrowser(
    inject(PLATFORM_ID),
  );

  private readonly claveLocal = 'recoleccion_alertas_registro_v1';

  private readonly api = environment.apiUrl.replace(/\/+$/, '') +
    '/publico/alertas';

  private readonly estadoSubject =
    new BehaviorSubject<EstadoAlertasWeb>({
      registrado: false,
      activo: false,
      ocupado: false,
      mensaje: '',
      error: '',
    });

  readonly estado$ = this.estadoSubject.asObservable();

  private referencia: ReferenciaRegistro | null = null;

  private messaging: Messaging | null = null;

  private registroSW: ServiceWorkerRegistration | null = null;

  private iniciado = false;
  private escuchando = false;

  private ultimaSincronizacion = 0;

  get tieneRegistro(): boolean {
    return this.referencia !== null;
  }

  iniciar(): void {
    if (!this.navegador || this.iniciado) {
      return;
    }

    this.iniciado = true;
    this.referencia = this.leerReferencia();

    this.actualizar({
      registrado: this.tieneRegistro,
    });

    // Solo se sincroniza si el usuario ya activó los avisos.
    this.sincronizar();

    window.addEventListener('focus', () => {
      if (
        Date.now() - this.ultimaSincronizacion >
        10 * 60_000
      ) {
        this.sincronizar();
      }
    });
  }

  guardarRegistro(
    idSuscripcion: string,
    claveRegistro: string,
  ): boolean {
    this.referencia = {
      id_suscripcion: idSuscripcion,
      clave_registro: claveRegistro,
      habilitado: false,
    };

    this.actualizar({
      registrado: true,
      activo: false,
      mensaje:
        'Registro guardado. Puedes activar los avisos de este navegador.',
      error: '',
    });

    return this.persistir();
  }

  activar(): Promise<boolean> {
    return this.ejecutar(async () => {
      const referencia = this.referencia;

      if (!referencia) {
        throw new Error(
          'Completa primero el registro de avisos.',
        );
      }

      if (
        !this.navegador ||
        !window.isSecureContext ||
        !('Notification' in window) ||
        !('serviceWorker' in navigator)
      ) {
        throw new Error(
          'Este navegador necesita un contexto seguro y soporte de notificaciones.',
        );
      }

      // Se solicita desde el clic del usuario,
      // antes de cualquier otra operación asíncrona.
      const permiso =
        await Notification.requestPermission();

      if (permiso !== 'granted') {
        throw new Error(
          'No se autorizaron las notificaciones. ' +
          'Si las bloqueaste, cambia el permiso del sitio en tu navegador.',
        );
      }

      await this.vincular(referencia);
    });
  }

  desactivar(): Promise<boolean> {
    return this.ejecutar(async () => {
      const referencia = this.referencia;

      if (!referencia) {
        return;
      }

      referencia.habilitado = false;

      this.persistir();

      this.actualizar({
        activo: false,
      });

      try {
        await this.peticion('/baja', {
          id_suscripcion:
            referencia.id_suscripcion,

          clave_registro:
            referencia.clave_registro,
        });
      } finally {
        // Intentar cancelar también la suscripción push local.
        try {
          if (await isSupported()) {
            await deleteToken(
              this.obtenerMessaging(),
            );
          }
        } catch {
          // Si la baja del servidor fue confirmada,
          // el backend ya excluye este registro.
        }
      }

      this.actualizar({
        mensaje:
          'Los avisos de este navegador están desactivados.',
      });
    });
  }

  async cambiarRegistro(): Promise<boolean> {
    const confirmado = await this.desactivar();

    if (!confirmado) {
      return false;
    }

    this.referencia = null;

    try {
      localStorage.removeItem(this.claveLocal);
    } catch {
      // La baja del servidor ya fue confirmada.
    }

    this.actualizar({
      registrado: false,
      activo: false,
      mensaje: '',
      error: '',
    });

    return true;
  }

  private sincronizar(): void {
    if (
      !this.referencia?.habilitado ||
      this.estadoSubject.value.ocupado
    ) {
      return;
    }

    this.ultimaSincronizacion = Date.now();

    if (
      !('Notification' in window) ||
      Notification.permission !== 'granted'
    ) {
      void this.desactivar();
      return;
    }

    const referencia = this.referencia;

    // No pedir permisos automáticamente.
    void this.ejecutar(
      () => this.vincular(referencia),
    );
  }

  private async vincular(
    referencia: ReferenciaRegistro,
  ): Promise<void> {
    await this.prepararFirebase();

    const token = await getToken(
      this.messaging!,
      {
        vapidKey: firebaseVapidKey,
        serviceWorkerRegistration:
          this.registroSW!,
      },
    );

    if (!token) {
      throw new Error(
        'No se pudo obtener el identificador de este navegador.',
      );
    }

    await this.peticion('/dispositivo', {
      id_suscripcion:
        referencia.id_suscripcion,

      clave_registro:
        referencia.clave_registro,

      token_push: token,

      permiso_notificaciones:
        'AUTORIZADO',
    });

    referencia.habilitado = true;
    this.referencia = referencia;

    const conservado = this.persistir();

    this.ultimaSincronizacion = Date.now();

    this.actualizar({
      registrado: true,
      activo: true,

      mensaje: conservado
        ? 'Las notificaciones están activadas en este navegador.'
        : 'Las notificaciones están activadas, pero no se pudo conservar la referencia local del registro.',
    });
  }

  private obtenerMessaging(): Messaging {
    if (!this.messaging) {
      const nombre = 'avisos-web-publicos';

      const app =
        getApps().find(
          aplicacion => aplicacion.name === nombre,
        ) ??
        initializeApp(
          firebaseWebConfig,
          nombre,
        );

      this.messaging = getMessaging(app);
    }

    return this.messaging;
  }

  private async prepararFirebase(): Promise<void> {
    if (!(await isSupported())) {
      throw new Error(
        'Este navegador no admite Firebase Messaging.',
      );
    }

    this.obtenerMessaging();

    this.registroSW =
      await navigator.serviceWorker.register(
        '/firebase-messaging-sw.js',
        {
          scope:
            '/firebase-cloud-messaging-push-scope/',
        },
      );

    await this.esperarActivacion(
      this.registroSW,
    );

    if (this.escuchando) {
      return;
    }

    this.escuchando = true;

    onMessage(
      this.messaging!,
      payload => {
        if (
          payload.data?.['canal'] !== 'PUBLICO_WEB' ||
          !this.referencia?.habilitado ||
          Notification.permission !== 'granted'
        ) {
          return;
        }

        void this.registroSW
          ?.showNotification(
            payload.notification?.title ||
            'Aviso de recolección',
            {
              body:
                payload.notification?.body ||
                'Consulta el estado de tu ruta.',

              tag:
                'aviso-web-' +
                (payload.data?.['id_aviso'] || ''),

              data: {
                url: '/rutas',
              },
            },
          )
          .catch(() => {
            this.actualizar({
              error:
                'Llegó un aviso, pero el navegador no pudo mostrarlo.',
            });
          });
      },
    );
  }

  private async esperarActivacion(
    registro: ServiceWorkerRegistration,
  ): Promise<void> {
    if (registro.active) {
      return;
    }

    const worker =
      registro.installing ||
      registro.waiting;

    if (!worker) {
      throw new Error(
        'No se pudo iniciar el servicio de notificaciones.',
      );
    }

    await new Promise<void>((resolve, reject) => {
      const temporizador = setTimeout(() => {
        worker.removeEventListener(
          'statechange',
          revisar,
        );

        reject(
          new Error(
            'El servicio de notificaciones tardó demasiado en activarse.',
          ),
        );
      }, 20000);

      const revisar = () => {
        if (
          worker.state !== 'activated' &&
          worker.state !== 'redundant'
        ) {
          return;
        }

        clearTimeout(temporizador);

        worker.removeEventListener(
          'statechange',
          revisar,
        );

        if (worker.state === 'activated') {
          resolve();
        } else {
          reject(
            new Error(
              'No se pudo activar el servicio de notificaciones.',
            ),
          );
        }
      };

      worker.addEventListener(
        'statechange',
        revisar,
      );

      revisar();
    });
  }

  private async peticion(
    ruta: string,
    datos: object,
  ): Promise<void> {
    const respuesta = await firstValueFrom(
      this.http.post<{
        success: boolean;
        message: string;
      }>(
        this.api + ruta,
        datos,
      ).pipe(
        timeout(15000),
      ),
    );

    if (!respuesta.success) {
      throw new Error(
        respuesta.message ||
        'No se pudo completar la operación.',
      );
    }
  }

  private leerReferencia():
    ReferenciaRegistro | null {
    try {
      const datos = JSON.parse(
        localStorage.getItem(this.claveLocal) ||
        'null',
      );

      const uuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

      if (
        !datos ||
        !uuid.test(String(datos.id_suscripcion)) ||
        !uuid.test(String(datos.clave_registro))
      ) {
        return null;
      }

      return {
        id_suscripcion:
          datos.id_suscripcion,

        clave_registro:
          datos.clave_registro,

        habilitado:
          datos.habilitado === true,
      };
    } catch {
      return null;
    }
  }

  private persistir(): boolean {
    try {
      localStorage.setItem(
        this.claveLocal,
        JSON.stringify(this.referencia),
      );

      return true;
    } catch {
      return false;
    }
  }

  private actualizar(
    cambios: Partial<EstadoAlertasWeb>,
  ): void {
    this.estadoSubject.next({
      ...this.estadoSubject.value,
      ...cambios,
    });
  }

  private async ejecutar(
    tarea: () => Promise<void>,
  ): Promise<boolean> {
    if (this.estadoSubject.value.ocupado) {
      return false;
    }

    this.actualizar({
      ocupado: true,
      error: '',
    });

    try {
      await tarea();
      return true;
    } catch (error: unknown) {
      const detalle = error as {
        error?: { message?: string };
        message?: string;
      };

      this.actualizar({
        error:
          detalle?.error?.message ||
          detalle?.message ||
          'No se pudo completar la operación.',
      });

      return false;
    } finally {
      this.actualizar({
        ocupado: false,
      });
    }
  }
}
