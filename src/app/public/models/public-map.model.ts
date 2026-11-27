import { PublicId, PublicLocation, PublicRoute } from './public-qr.model';

export interface PublicMapItem {
  id_recorrido: PublicId;

  estado: 'EN_CURSO' | 'PAUSADO';

  tipo_vehiculo: string;

  ruta: PublicRoute;

  ubicacion: PublicLocation;
}

export interface PublicMapSnapshot {
  generado_en: string;

  truncado: boolean;

  items: PublicMapItem[];
}
