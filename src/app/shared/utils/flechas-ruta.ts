import type {
  Map as MapboxMap,
  SymbolLayerSpecification,
} from 'mapbox-gl';

const IMAGEN_FLECHA = 'ruta-flecha-direccion-v1';

/**
 * Agrega flechas a una capa de línea existente.
 * Comparte su fuente, por lo que las flechas se actualizan
 * automáticamente al modificar la geometría.
 */
export function agregarFlechasRuta(
  mapa: MapboxMap,
  idLinea: string,
): void {
  const linea = mapa.getLayer(idLinea);

  if (!linea || linea.type !== 'line') return;

  const idFlechas = `${idLinea}-flechas`;

  if (mapa.getLayer(idFlechas)) return;

  const fuente = mapa.getSource(linea.source);

  // Aplicar solamente a geometrías de nuestra aplicación.
  if (!fuente || fuente.type !== 'geojson') return;

  if (!mapa.hasImage(IMAGEN_FLECHA)) {
    const canvas =
      mapa.getCanvas().ownerDocument.createElement('canvas');

    canvas.width = 48;
    canvas.height = 48;

    const contexto = canvas.getContext('2d');

    if (!contexto) {
      throw new Error('No se pudo crear la flecha de dirección.');
    }

    // La flecha apunta a la derecha.
    // Mapbox la orienta siguiendo el sentido del LineString.
    contexto.beginPath();
    contexto.moveTo(9, 12);
    contexto.lineTo(35, 24);
    contexto.lineTo(9, 36);
    contexto.lineTo(15, 24);
    contexto.closePath();

    contexto.lineJoin = 'round';
    contexto.strokeStyle = '#0f172a';
    contexto.lineWidth = 4;
    contexto.stroke();

    contexto.fillStyle = '#ffffff';
    contexto.fill();

    mapa.addImage(
      IMAGEN_FLECHA,
      contexto.getImageData(0, 0, 48, 48),
      { pixelRatio: 2 },
    );
  }

  const capa: SymbolLayerSpecification = {
    id: idFlechas,
    type: 'symbol',
    source: linea.source,

    // Evita dibujar flechas sobre puntos o polígonos.
    filter: [
      'all',
      ['==', '$type', 'LineString'],
      ...(linea.filter ? [linea.filter] : []),
    ],

    minzoom: 12,

    layout: {
      'symbol-placement': 'line',
      'symbol-spacing': 85,

      'icon-image': IMAGEN_FLECHA,
      'icon-size': 1,

      'icon-rotation-alignment': 'map',
      'icon-pitch-alignment': 'map',
      'icon-keep-upright': false,

      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    },
  };

  mapa.addLayer(capa);
}

/**
 * Útil para el mapa público que muestra varias rutas.
 * Examina únicamente capas de línea con fuentes GeoJSON.
 */
export function agregarFlechasDelMapa(mapa: MapboxMap): void {
  const lineas = (mapa.getStyle().layers ?? [])
    .filter(capa => capa.type === 'line')
    .map(capa => capa.id);

  for (const id of lineas) {
    agregarFlechasRuta(mapa, id);
  }
}
