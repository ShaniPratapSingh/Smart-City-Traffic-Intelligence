import { useEffect, useMemo, useRef, useState } from 'react'
import { CircleMarker, MapContainer, TileLayer } from 'react-leaflet'
import { mappls } from 'mappls-web-maps'

export type MapLayerMode = 'vector' | 'satellite' | 'hybrid'

export type MapCircle = {
  id: string
  center: [number, number]
  radius: number
  color: string
  fillColor: string
  fillOpacity: number
  weight: number
  onClick?: () => void
}

interface MapMyIndiaMapProps {
  center: [number, number]
  zoom?: number
  circles?: MapCircle[]
  className?: string
  showLayerSwitcher?: boolean
  layerMode?: MapLayerMode
  onLayerModeChange?: (mode: MapLayerMode) => void
}

export default function MapMyIndiaMap({
  center,
  zoom = 12,
  circles = [],
  className = 'h-full w-full',
  showLayerSwitcher = true,
  layerMode = 'vector',
  onLayerModeChange,
}: MapMyIndiaMapProps) {
  const mapContainerId = useMemo(() => `mapmyindia-map-${Math.random().toString(36).slice(2, 10)}`, [])
  const mapRef = useRef<any>(null)
  const overlayRefs = useRef<any[]>([])
  const [mapReady, setMapReady] = useState(false)
  const [provider, setProvider] = useState<'mapmyindia' | 'osm'>('osm')
  const [isInitializing, setIsInitializing] = useState(false)

  const token = import.meta.env.VITE_MAPMYINDIA_API_KEY || ''

  useEffect(() => {
    if (!token) {
      setProvider('osm')
      setMapReady(true)
      setIsInitializing(false)
      return
    }

    setIsInitializing(true)

    const sdk = new mappls()
    let timeoutId: number | undefined
    let didSetFallback = false

    const fallBackToOsm = () => {
      if (didSetFallback) return
      didSetFallback = true
      setProvider('osm')
      setMapReady(true)
      setIsInitializing(false)
      console.warn('MapMyIndia SDK unavailable; falling back to OpenStreetMap.')
    }

    try {
      timeoutId = window.setTimeout(() => {
        if (!mapRef.current) {
          fallBackToOsm()
        }
      }, 10000)

      sdk.initialize(
        token,
        {
          map: true,
          version: '3.0',
          layer: layerMode,
        },
        () => {
          if (timeoutId) window.clearTimeout(timeoutId)
          try {
            const map = sdk.Map({
              id: mapContainerId,
              properties: {
                center,
                zoom,
              },
            })

            mapRef.current = map
            setProvider('mapmyindia')
            setMapReady(true)
          } catch (initErr) {
            console.error(initErr)
            fallBackToOsm()
          } finally {
            setIsInitializing(false)
          }
        },
      )
    } catch (initErr) {
      console.error(initErr)
      fallBackToOsm()
      if (timeoutId) window.clearTimeout(timeoutId)
    }

    return () => {
      overlayRefs.current.forEach((overlay) => {
        try {
          if (mapRef.current) {
            sdk.removeLayer({ map: mapRef.current, layer: overlay })
          }
        } catch {
          // ignore cleanup errors
        }
      })
      overlayRefs.current = []
      if (mapRef.current) {
        try {
          mapRef.current.remove()
        } catch {
          // ignore cleanup errors
        }
        mapRef.current = null
      }
      if (timeoutId) window.clearTimeout(timeoutId)
      setMapReady(false)
      setIsInitializing(false)
    }
  }, [center, mapContainerId, token, zoom, layerMode])

  useEffect(() => {
    if (provider !== 'mapmyindia' || !mapReady || !mapRef.current) return

    overlayRefs.current.forEach((overlay) => {
      try {
        if (mapRef.current) {
          const sdkInstance = new mappls()
          sdkInstance.removeLayer({ map: mapRef.current, layer: overlay })
        }
      } catch {
        // ignore cleanup errors
      }
    })
    overlayRefs.current = []

    circles.forEach((circle) => {
      try {
        const sdkInstance = new mappls()
        const overlay = sdkInstance.Circle({
          map: mapRef.current,
          center: circle.center,
          radius: circle.radius,
          strokeColor: circle.color,
          strokeWeight: circle.weight,
          fillColor: circle.fillColor,
          fillOpacity: circle.fillOpacity,
        })
        if (overlay && typeof overlay.on === 'function') {
          overlay.on('click', () => circle.onClick?.())
        }
        if (overlay) {
          overlayRefs.current.push(overlay)
        }
      } catch (circleErr) {
        console.error(circleErr)
      }
    })
  }, [circles, mapReady, provider])

  useEffect(() => {
    if (provider !== 'mapmyindia' || !mapReady || !mapRef.current) return
    try {
      mapRef.current.setCenter(center)
      mapRef.current.setZoom(zoom)
    } catch {
      // ignore view update errors
    }
  }, [center, mapReady, provider, zoom])

  const availableLayerOptions = provider === 'mapmyindia'
    ? [
        { value: 'vector', label: 'Standard' },
        { value: 'satellite', label: 'Satellite' },
        { value: 'hybrid', label: 'Hybrid' },
      ]
    : [{ value: 'vector', label: 'Standard' }]

  return (
    <div className={`relative ${className}`}>
      {provider === 'osm' ? (
        <MapContainer center={center} zoom={zoom} className="h-full w-full" scrollWheelZoom>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {circles.map((circle) => (
            <CircleMarker
              key={circle.id}
              center={circle.center}
              radius={Math.max(circle.radius * 1.4, 3)}
              pathOptions={{
                color: circle.color,
                fillColor: circle.fillColor,
                fillOpacity: circle.fillOpacity,
                weight: circle.weight,
              }}
              eventHandlers={{
                click: () => circle.onClick?.(),
              }}
            />
          ))}
        </MapContainer>
      ) : (
        <div id={mapContainerId} className="h-full w-full" />
      )}
      <div className="absolute left-3 top-3 z-50 inline-flex items-center rounded-full border border-border bg-background/80 px-2.5 py-1 text-[11px] font-medium text-foreground shadow-sm backdrop-blur">
        <span className="mr-1.5 h-1.75 w-1.75 rounded-full bg-emerald-400" />
        {provider === 'mapmyindia' ? 'MapMyIndia' : 'OpenStreetMap'}
      </div>
      {showLayerSwitcher && (
        <div className="absolute right-3 top-3 z-50 flex gap-1 rounded-xl border border-border bg-background/75 p-1 backdrop-blur">
          {availableLayerOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => onLayerModeChange?.(option.value as MapLayerMode)}
              className={`rounded-lg px-2.5 py-1 text-[11px] ${layerMode === option.value ? 'bg-sky-500/15 text-sky-200' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
      {isInitializing && (
        <div className="absolute inset-x-3 top-14 z-50 rounded-lg border border-sky-500/20 bg-background/80 p-3 text-xs text-sky-200 backdrop-blur">
          Loading map…
        </div>
      )}
    </div>
  )
}
