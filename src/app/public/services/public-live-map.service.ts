import { Injectable, NgZone, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject, Subscription, timeout } from 'rxjs';
import { io } from 'socket.io-client';

// Environment
import { environment } from 'src/environments/environment';

// Interfaces
import { PublicMapSnapshot } from '../models/public-map.model';

export interface EstadoMapaPublico {
  datos: PublicMapSnapshot | null;
  conectado: boolean;
  canal: 'socket' | 'http' | null;
  recibidoEn: number;
  error: string;
}

@Injectable({
  providedIn: 'root',
})
export class PublicLiveMapService {
  private readonly http = inject(HttpClient);
  private readonly zone = inject(NgZone);
  private readonly refrescarSubject = new Subject<void>();

  refrescar(): void {
    this.refrescarSubject.next();
  }

  observar(): Observable<EstadoMapaPublico> {
    return new Observable<EstadoMapaPublico>(
      observer => {
        let cerrado = false;

        let ultimaConsulta = 0;
        let ultimaVersion = -Infinity;

        let consulta:
          Subscription | undefined;

        let estado: EstadoMapaPublico = {
          datos: null,
          conectado: false,
          canal: null,
          recibidoEn: 0,
          error: '',
        };

        const publicar = (
          cambios: Partial<EstadoMapaPublico>,
        ) => {
          if (cerrado) return;

          estado = {
            ...estado,
            ...cambios,
          };

          this.zone.run(() => {
            observer.next(estado);
          });
        };

        const recibir = (
          datos: PublicMapSnapshot,
          canal: 'socket' | 'http',
        ) => {
          const version = Date.parse(
            datos?.generado_en,
          );

          if (
            !Array.isArray(datos?.items) ||
            !Number.isFinite(version)
          ) {
            publicar({
              error:
                'La información del mapa no es válida.',
            });

            return;
          }

          // Una respuesta HTTP anterior no reemplaza
          // un estado más reciente recibido por socket.
          if (version < ultimaVersion) {
            return;
          }

          ultimaVersion = version;

          publicar({
            datos,
            canal,
            recibidoEn: Date.now(),
            error: '',
          });
        };

        const consultar = (
          forzar = false,
        ) => {
          if (
            cerrado ||
            (consulta && !consulta.closed)
          ) {
            return;
          }

          if (
            !forzar &&
            Date.now() - ultimaConsulta < 10000
          ) {
            return;
          }

          ultimaConsulta = Date.now();

          const url =
            environment.apiUrl.replace(/\/+$/, '') +
            '/publico/mapa';

          consulta = this.http
            .get<{
              success: boolean;
              data: PublicMapSnapshot;
            }>(url)
            .pipe(
              timeout(10000),
            )
            .subscribe({
              next: respuesta => {
                if (respuesta.success) {
                  recibir(
                    respuesta.data,
                    'http',
                  );
                } else {
                  publicar({
                    error:
                      'No se pudo actualizar el mapa.',
                  });
                }
              },

              error: () => {
                publicar({
                  error:
                    'No se pudo actualizar el mapa. Se volverá a intentar.',
                });
              },
            });
        };

        const socket = io(
          environment.socketUrl.replace(/\/+$/, '') +
          '/mapa-publico',
          {
            path: '/socket.io',

            autoConnect: false,

            forceNew: true,
            multiplex: false,

            reconnection: true,
            timeout: 10000,
          },
        );

        socket.on('connect', () => {
          publicar({
            conectado: true,
          });
        });

        socket.on(
          'mapa:actualizado',
          (datos: PublicMapSnapshot) => {
            recibir(datos, 'socket');
          },
        );

        socket.on('mapa:error', () => {
          publicar({
            error:
              'La conexión en vivo no pudo actualizar el mapa.',
          });

          consultar();
        });

        socket.on('disconnect', () => {
          publicar({
            conectado: false,
          });

          consultar();
        });

        socket.on('connect_error', () => {
          publicar({
            conectado: false,
          });

          consultar();
        });

        const manual =
          this.refrescarSubject.subscribe(() => {
            consultar(true);
          });

        // Respaldo si no llegan actualizaciones por socket.
        const reloj = setInterval(() => {
          if (
            !socket.connected ||
            Date.now() - estado.recibidoEn > 25000
          ) {
            consultar();
          }
        }, 15000);

        publicar({});

        consultar(true);
        socket.connect();

        return () => {
          cerrado = true;

          clearInterval(reloj);

          manual.unsubscribe();
          consulta?.unsubscribe();

          socket.removeAllListeners();
          socket.disconnect();
        };
      },
    );
  }
}
