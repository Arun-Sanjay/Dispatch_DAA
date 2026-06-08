import type { StyleSpecification } from 'maplibre-gl'

// A self-contained dark tactical basemap: CARTO dark (label-free) raster, no API key,
// dimmed and desaturated to sit under the colored data overlay. Reliable for a localhost
// demo — falls back to the void background colour if tiles are unavailable.
export const MAP_STYLE: StyleSpecification = {
  version: 8,
  glyphs: 'https://fonts.openmaptiles.org/{fontstack}/{range}.pbf',
  sources: {
    carto: {
      type: 'raster',
      tiles: [
        'https://a.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}@2x.png',
        'https://b.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}@2x.png',
        'https://c.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}@2x.png',
        'https://d.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}@2x.png',
      ],
      tileSize: 256,
      attribution: '© OpenStreetMap © CARTO',
    },
  },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#0A0E14' } },
    {
      id: 'carto',
      type: 'raster',
      source: 'carto',
      paint: {
        'raster-opacity': 1.0,
        'raster-contrast': 0.32,
        'raster-saturation': -0.1,
        'raster-brightness-min': 0.16,
        'raster-brightness-max': 1.0,
      },
    },
  ],
}
