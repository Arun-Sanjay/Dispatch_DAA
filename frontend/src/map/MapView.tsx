import { useEffect, useRef } from 'react'
import maplibregl from 'maplibre-gl'
import { MapboxOverlay } from '@deck.gl/mapbox'
import { MAP_STYLE } from './style'
import { buildLayers, type Shockwave } from './layers'
import { useStore } from '../store/store'
import { SEV_RGB } from '../theme/palette'

export default function MapView() {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const placeMode = useStore((s) => s.placeMode)

  useEffect(() => {
    if (!containerRef.current) return
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: MAP_STYLE,
      center: [77.5946, 12.9716],
      zoom: 13.1,
      pitch: 0,
      bearing: -12,
      attributionControl: false,
      canvasContextAttributes: { antialias: true },
      dragRotate: true,
    })
    mapRef.current = map
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right')

    const overlay = new MapboxOverlay({ interleaved: false, layers: [] })
    map.addControl(overlay as unknown as maplibregl.IControl)

    map.on('load', () => map.resize())
    const ro = new ResizeObserver(() => map.resize())
    ro.observe(containerRef.current)

    const shockwaves: Shockwave[] = []
    let lastInit: unknown = null
    let lastSeq = -1
    let lastSurge = 0
    let raf = 0

    const tick = () => {
      const st = useStore.getState()
      const now = performance.now()

      if (st.init && st.init !== lastInit) {
        lastInit = st.init
        const [minlon, minlat, maxlon, maxlat] = st.init.bbox
        map.fitBounds([[minlon, minlat], [maxlon, maxlat]], { padding: 64, duration: 1500, bearing: -12, pitch: 16 })
      }

      if (st.state && st.eventSeq !== lastSeq) {
        lastSeq = st.eventSeq
        for (const ev of st.state.events) {
          if (ev.event === 'call_new')
            shockwaves.push({ lon: ev.lon!, lat: ev.lat!, color: SEV_RGB[ev.level || 'OMEGA'], start: now })
        }
        const surge = st.state.events.find((ev) => ev.event === 'surge') as any
        if (surge && now - lastSurge > 4000) {
          lastSurge = now
          map.easeTo({ center: [surge.lon, surge.lat], zoom: 14.2, pitch: 52, bearing: -22, duration: 2000 })
          window.setTimeout(() => map.easeTo({ pitch: 28, zoom: 13.5, bearing: -12, duration: 3600 }), 6800)
        }
      }
      while (shockwaves.length && now - shockwaves[0].start > 1200) shockwaves.shift()

      overlay.setProps({
        layers: buildLayers({
          init: st.init, state: st.state, engine: st.engine, now,
          stateWall: st.stateWall, paused: st.paused, speed: st.speed, shockwaves,
        }),
      })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      map.remove()
      mapRef.current = null
    }
  }, [])

  // Place a call by un-projecting the click — robust against the deck overlay / drag
  // detection that can swallow MapLibre's own 'click' event.
  const handlePlaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const map = mapRef.current
    if (!map) return
    const rect = e.currentTarget.getBoundingClientRect()
    const ll = map.unproject([e.clientX - rect.left, e.clientY - rect.top])
    const st = useStore.getState()
    st.spawn(ll.lng, ll.lat, st.placeLevel)
  }

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full" />
      {placeMode && (
        <div
          data-testid="place-overlay"
          className="absolute inset-0 z-[6]"
          style={{ cursor: 'crosshair' }}
          onClick={handlePlaceClick}
        />
      )}
    </div>
  )
}
