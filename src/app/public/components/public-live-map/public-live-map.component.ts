import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, Input, NgZone, OnChanges, OnDestroy, OnInit, PLATFORM_ID, SimpleChanges, ViewChild, inject } from '@angular/core';
import { DOCUMENT, DatePipe, isPlatformBrowser } from '@angular/common';
import { Subscription } from 'rxjs';

// Interfaces - MAPBOX
import type { GeoJSONSource, Map as MapboxMap, Marker, Popup } from 'mapbox-gl';
import type { Feature, FeatureCollection, LineString } from 'geojson';

// Environment
import { environment } from 'src/environments/environment';

// Interfaces
import { PublicAvailableLocation, PublicId, PublicRoute } from '../../models/public-qr.model';
import { PublicMapItem } from '../../models/public-map.model';
import { crearMarcadorRecolector } from '../../../shared/utils/marcador-recolector';

// Services
import { EstadoMapaPublico, PublicLiveMapService } from '../../services/public-live-map.service';

type MapboxAPI = typeof import('mapbox-gl').default;

import { agregarFlechasDelMapa } from '../../../shared/utils/flechas-ruta';

interface MarcadorPublico {
  marker: Marker;
  popup: Popup;
  elemento: HTMLButtonElement;
}

@Component({
  selector: 'app-public-live-map',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './public-live-map.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicLiveMapComponent implements OnInit, AfterViewInit, OnChanges, OnDestroy {

  @Input() idRuta: PublicId | null = null;
  @Input() idZona: PublicId | null = null;

  // Permite dibujar la ruta consultada aunque no tenga
  // un recorrido activo en ese momento.
  @Input()
  rutaBase: PublicRoute | null = null;

  @ViewChild('contenedor', { static: true })
  private contenedor!: ElementRef<HTMLDivElement>;

  private readonly api = inject(PublicLiveMapService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly zone = inject(NgZone);
  private readonly document = inject(DOCUMENT);
  private readonly navegador = isPlatformBrowser(inject(PLATFORM_ID));

  estado: EstadoMapaPublico = {
    datos: null,
    conectado: false,
    canal: null,
    recibidoEn: 0,
    error: '',
  };

  seleccion = '';
  errorMapa = '';

  private mapbox?: MapboxAPI;
  private mapa?: MapboxMap;

  private consulta?: Subscription;

  private reloj?: ReturnType<typeof setInterval>;

  private observer?: ResizeObserver;

  private listo = false;
  private destruido = false;

  private ajuste = '';
  private firmaRutas = '';

  private readonly marcadores = new Map<string, MarcadorPublico>();

  private trazados: FeatureCollection<LineString> = {
    type: 'FeatureCollection',
    features: [],
  };

  get candidatos(): PublicMapItem[] {
    return (
      this.estado.datos?.items ?? []
    ).filter(item => {
      const mismaRuta =
        this.idRuta == null ||
        String(item.ruta.id_ruta) ===
        String(this.idRuta);

      const mismaZona =
        this.idZona == null ||
        String(item.ruta.zona.id_zona) ===
        String(this.idZona);

      return mismaRuta && mismaZona;
    });
  }

  get visibles(): PublicMapItem[] {
    const items = this.candidatos;

    return this.seleccion
      ? items.filter(
        item =>
          String(item.id_recorrido) ===
          this.seleccion,
      )
      : items;
  }

  get enVivo(): boolean {
    return (
      this.estado.conectado &&
      this.estado.canal === 'socket' &&
      !this.estado.error &&
      Date.now() - this.estado.recibidoEn < 25000
    );
  }

  get totalGps(): number {
    return this.visibles.filter(
      item => this.ubicacionVigente(item) !== null,
    ).length;
  }

  ngOnInit(): void {
    if (!this.navegador) return;

    this.consulta = this.api
      .observar()
      .subscribe(estado => {
        this.estado = estado;

        if (
          this.seleccion &&
          !this.candidatos.some(
            item =>
              String(item.id_recorrido) ===
              this.seleccion,
          )
        ) {
          this.seleccion = '';
        }

        this.sincronizar();
        this.cdr.markForCheck();
      });

    // Retirar posiciones vencidas aunque se pierda Internet.
    this.reloj = setInterval(() => {
      this.actualizarMarcadores();
      this.cdr.markForCheck();
    }, 1000);
  }

  ngAfterViewInit(): void {
    if (!this.navegador) return;

    this.mapbox = (
      window as unknown as {
        mapboxgl?: MapboxAPI;
      }
    ).mapboxgl;

    if (
      !this.mapbox ||
      !environment.mapboxToken
    ) {
      this.errorMapa =
        'No se pudo inicializar el mapa.';

      this.cdr.markForCheck();
      return;
    }

    try {
      this.mapa = new this.mapbox.Map({
        container:
          this.contenedor.nativeElement,

        accessToken:
          environment.mapboxToken,

        style:          'mapbox://styles/mapbox/streets-v12',

        center: [-71.9556, -13.3214],
        zoom: 14,
      });

      this.mapa.addControl(
        new this.mapbox.NavigationControl(),
        'top-right',
      );

      this.mapa.on('load', () => {
        if (
          this.destruido ||
          !this.mapa
        ) {
          return;
        }

        this.mapa.addSource(
          'rutas-publicas',
          {
            type: 'geojson',
            data: this.trazados,
          },
        );

        this.mapa.addLayer({
          id: 'rutas-publicas-borde',
          type: 'line',
          source: 'rutas-publicas',

          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },

          paint: {
            'line-color': '#ffffff',
            'line-width': 7,
            'line-opacity': 0.85,
          },
        });

        this.mapa.addLayer({
          id: 'rutas-publicas-linea',
          type: 'line',
          source: 'rutas-publicas',

          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },

          paint: {
            'line-color': [
              'get',
              'color',
            ],

            'line-width': 4,
            'line-opacity': 0.95,
          },
        });

        agregarFlechasDelMapa(this.mapa);

        this.listo = true;
        this.firmaRutas = '';

        this.sincronizar();
      });

      this.mapa.on('error', () => {
        if (this.destruido) return;

        this.zone.run(() => {
          this.errorMapa =
            'No se pudo cargar parte del mapa. Comprueba tu conexión.';

          this.cdr.markForCheck();
        });
      });

      if ('ResizeObserver' in window) {
        this.observer =
          new ResizeObserver(() => {
            this.mapa?.resize();
          });

        this.observer.observe(
          this.contenedor.nativeElement,
        );
      }
    } catch {
      this.errorMapa =
        'El navegador no pudo cargar el mapa.';

      this.cdr.markForCheck();
    }
  }

  ngOnChanges(
    changes: SimpleChanges,
  ): void {
    if (
      changes['idRuta'] ||
      changes['idZona']
    ) {
      this.seleccion = '';
      this.ajuste = '';
    }

    this.sincronizar();
  }

  seleccionar(id: string): void {
    this.seleccion = id;
    this.ajuste = '';

    this.sincronizar();
  }

  actualizar(): void {
    this.api.refrescar();
  }

  ajustarVista(): void {
    this.encuadrar();
  }

  colorRuta(color: string): string {
    return /^#[0-9a-f]{6}$/i.test(color || '')
      ? color
      : '#2563eb';
  }

  ubicacionVigente(
    item: PublicMapItem,
  ): PublicAvailableLocation | null {
    const ubicacion = item.ubicacion;

    if (!ubicacion?.disponible) {
      return null;
    }

    if (
      !Number.isFinite(ubicacion.latitud) ||
      !Number.isFinite(ubicacion.longitud) ||
      Math.abs(ubicacion.latitud) > 90 ||
      Math.abs(ubicacion.longitud) > 180
    ) {
      return null;
    }

    const vencimiento = Date.parse(
      ubicacion.valida_hasta,
    );

    return (
      Number.isFinite(vencimiento) &&
      vencimiento > Date.now()
    )
      ? ubicacion
      : null;
  }

  private sincronizar(): void {
    if (
      !this.mapa ||
      !this.listo ||
      this.destruido
    ) {
      return;
    }

    const rutas =
      new Map<string, PublicRoute>();

    for (const item of this.visibles) {
      const clave =
        String(item.ruta.id_ruta) +
        ':' +
        String(item.ruta.id_ruta_version);

      rutas.set(
        clave,
        item.ruta,
      );
    }

    const base = this.rutaBase;

    if (
      base &&
      !this.visibles.some(
        item =>
          String(item.ruta.id_ruta) ===
          String(base.id_ruta),
      )
    ) {
      rutas.set(
        'base',
        base,
      );
    }

    const features:
      Feature<LineString>[] = [];

    for (const ruta of rutas.values()) {
      const geometria =
        ruta.geometria_geojson;

      if (
        geometria?.type !== 'LineString' ||
        geometria.coordinates.length < 2
      ) {
        continue;
      }

      const valida =
        geometria.coordinates.every(
          punto =>
            Number.isFinite(punto[0]) &&
            Number.isFinite(punto[1]) &&
            Math.abs(punto[0]) <= 180 &&
            Math.abs(punto[1]) <= 90,
        );

      if (!valida) continue;

      features.push({
        type: 'Feature',

        properties: {
          color: this.colorRuta(
            ruta.color,
          ),
        },

        geometry: geometria,
      });
    }

    this.trazados = {
      type: 'FeatureCollection',
      features,
    };

    const firma =
      JSON.stringify(this.trazados);

    if (firma !== this.firmaRutas) {
      const fuente = this.mapa.getSource(
        'rutas-publicas',
      ) as GeoJSONSource;

      fuente.setData(this.trazados);

      this.firmaRutas = firma;
    }

    this.actualizarMarcadores();

    const claveVista = JSON.stringify({
      recorridos: this.visibles
        .map(item => String(item.id_recorrido))
        .sort(),

      seleccion: this.seleccion,

      base: [
        base?.id_ruta,
        base?.id_ruta_version,
      ],
    });

    // Ajustar al cambiar el conjunto de vehículos,
    // no con cada nueva posición GPS.
    if (
      claveVista !== this.ajuste &&
      this.encuadrar()
    ) {
      this.ajuste = claveVista;
    }
  }

  private actualizarMarcadores(): void {
    if (
      !this.mapa ||
      !this.mapbox ||
      !this.listo ||
      this.destruido
    ) {
      return;
    }

    const vigentes = new Set<string>();

    for (const item of this.visibles) {
      const ubicacion = this.ubicacionVigente(item);

      if (!ubicacion) continue;

      const id = String(item.id_recorrido);

      vigentes.add(id);

      let registro = this.marcadores.get(id);

      if (!registro) {
        // const elemento = this.document.createElement('button');
        const elemento = crearMarcadorRecolector(
          this.document,
          `Vehículo recolector de ${item.ruta.nombre}`,
        );

        elemento.type = 'button';

        elemento.style.cssText =
          'width:38px;height:38px;' +
          'border:3px solid white;' +
          'border-radius:50%;' +
          'color:white;font-size:16px;' +
          'display:flex;align-items:center;' +
          'justify-content:center;' +
          'box-shadow:0 2px 8px #0005;' +
          'cursor:pointer;';

        const icono = this.document.createElement('i');

        icono.className = 'fa-solid fa-truck';

        icono.setAttribute(
          'aria-hidden',
          'true',
        );

        elemento.appendChild(icono);

        const popup = new this.mapbox.Popup({
          offset: 24,
        });

        const marker = new this.mapbox.Marker({
          element: elemento,
          anchor: 'center',
        })
          .setLngLat([
            ubicacion.longitud,
            ubicacion.latitud,
          ])
          .setPopup(popup)
          .addTo(this.mapa);

        registro = {
          marker,
          popup,
          elemento,
        };

        this.marcadores.set(
          id,
          registro,
        );
      }


      registro.elemento.style.setProperty(
        '--camion-color',
        this.colorRuta(item.ruta.color),
      );

      // registro.elemento.style.backgroundColor =
      //   this.colorRuta(item.ruta.color);

      registro.elemento.setAttribute(
        'aria-label',
        `${item.ruta.nombre}, recorrido ${id}`,
      );

      registro.marker.setLngLat([
        ubicacion.longitud,
        ubicacion.latitud,
      ]);

      // setText evita interpretar nombres como HTML.
      registro.popup.setText(
        `${item.ruta.codigo} · ${item.ruta.nombre}. ` +
        `Recorrido ${id}. ` +
        (
          item.estado === 'PAUSADO'
            ? 'Servicio pausado. '
            : 'Recolección en curso. '
        ) +
        'Ubicación aproximada.',
      );
    }

    for (const [id, registro] of this.marcadores) {
      if (!vigentes.has(id)) {
        registro.marker.remove();

        this.marcadores.delete(id);
      }
    }
  }

  private encuadrar(): boolean {
    if (
      !this.mapa ||
      !this.mapbox ||
      !this.listo
    ) {
      return false;
    }

    const puntos: number[][] = [];

    for (const feature of this.trazados.features) {
      puntos.push(
        ...feature.geometry.coordinates,
      );
    }

    for (const item of this.visibles) {
      const ubicacion =
        this.ubicacionVigente(item);

      if (ubicacion) {
        puntos.push([
          ubicacion.longitud,
          ubicacion.latitud,
        ]);
      }
    }

    if (!puntos.length) {
      return false;
    }

    const limites =
      new this.mapbox.LngLatBounds();

    for (const punto of puntos) {
      limites.extend([
        punto[0],
        punto[1],
      ]);
    }

    this.mapa.fitBounds(
      limites,
      {
        padding: 50,
        maxZoom: 15,
        duration: 600,
      },
    );

    return true;
  }

  ngOnDestroy(): void {
    this.destruido = true;

    this.consulta?.unsubscribe();

    clearInterval(this.reloj);

    this.observer?.disconnect();

    for (const registro of this.marcadores.values()) {
      registro.marker.remove();
    }

    this.marcadores.clear();

    this.mapa?.remove();
  }
}
