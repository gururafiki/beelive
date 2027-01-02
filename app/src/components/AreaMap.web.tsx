// A map with coloured areas and pins in the browser. AreaMap.tsx is the one for phones.
import { LngLatBounds, Map as MapLibre, Marker, setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { View } from 'react-native'
import { data, station, website, type Level } from '@/data'
import { mapLook } from './mapLook'
import { freePins, HomePin, StationPin, ZoomButtons, type MapProps, type Point } from './mapParts'

const LEVELS: Level[] = ['wards', 'boroughs']
setWorkerUrl('/maplibre-gl-worker.mjs')

export function AreaMap(props: MapProps) {
  const { level, colours, fit, space, from, picked = [], still, buttons, onPick } = props, { id, name, centre } = data[level], start = station(from)!
  const box = useRef<HTMLDivElement>(null), pick = useRef(onPick), [map, setMap] = useState<MapLibre>(), [, setZoom] = useState(0)
  useEffect(() => { pick.current = onPick })

  useEffect(() => {
    let one: MapLibre | undefined, gone = false
    mapLook().then((style) => {
      if (gone) return
      one = new MapLibre({ container: box.current!, style, bounds: [[-0.75, 51.2], [0.45, 51.8]], interactive: !still, attributionControl: false, dragRotate: false, pitchWithRotate: false })
      one.touchZoomRotate.disableRotation()
      one.on('load', () => {
        for (const level of LEVELS) {
          one!.addSource(level, { type: 'geojson', data: website(`data/${level}.geojson`), promoteId: 'id' })
          const coloured = ['to-boolean', ['feature-state', 'colour']]
          one!.addLayer({ id: level, source: level, type: 'fill', paint: { 'fill-color': ['coalesce', ['feature-state', 'colour'], '#fff'], 'fill-opacity': ['case', coloured, 0.86, 0] } as any })
          one!.addLayer({ id: `${level}-line`, source: level, type: 'line', paint: { 'line-color': '#fff', 'line-opacity': ['case', coloured, 1, 0] } as any })
          one!.addLayer({ id: `${level}-picked`, source: level, type: 'line', layout: { 'line-join': 'round' }, filter: ['==', ['get', 'id'], ''], paint: { 'line-color': '#0B2F2A', 'line-width': 3.2 } })
          one!.on('click', level, ({ features }) => pick.current?.(data[level].id.indexOf(features![0].id as string)))
        }
        setMap(one)
      })
      one.on('zoomend', () => setZoom(one!.getZoom()))
    })
    return () => { gone = true; one?.remove() }
  }, [still])

  useEffect(() => {
    for (const one of LEVELS) for (const part of ['', '-line', '-picked']) map?.setLayoutProperty(one + part, 'visibility', one === level ? 'visible' : 'none')
    colours.forEach((colour, area) => map?.setFeatureState({ source: level, id: data[level].id[area] }, { colour }))
  }, [map, level, colours])
  useEffect(() => { map?.setFilter(`${level}-picked`, ['in', ['get', 'id'], ['literal', picked.map((area) => data[level].id[area])]]) }, [map, level, `${picked}`])
  useEffect(() => {
    if (map && fit.length) map.fitBounds(fit.reduce((bounds, point) => bounds.extend(point), new LngLatBounds(fit[0], fit[0])), { padding: space, maxZoom: 12, duration: 800 })
  }, [map, JSON.stringify(fit)])

  return (
    <View className="absolute inset-0 bg-[#F6F3EA]">
      <div ref={box} role="region" aria-label="Map" style={{ position: 'absolute', inset: 0 }} />
      {map && <Spot map={map} at={[start.lon, start.lat]} anchor="center"><StationPin name={start.name} /></Spot>}
      {map && freePins(props, map.getZoom()).map(({ area, home }) => (
        <Spot key={id[area]} map={map} at={centre[area]} anchor="bottom" front={picked.includes(area)}>
          <HomePin name={name[area]} home={home} on={picked.includes(area)} onPress={() => onPick?.(area)} />
        </Spot>
      ))}
      {map && buttons && <ZoomButtons at={buttons} zoom={(by) => map.zoomTo(map.getZoom() + by)} />}
    </View>
  )
}

// Something that stays at its place while the map moves
function Spot({ map, at: [lon, lat], anchor, front, children }: { map: MapLibre; at: Point; anchor: 'center' | 'bottom'; front?: boolean; children: ReactNode }) {
  const [element] = useState(() => document.createElement('div'))
  useEffect(() => {
    const marker = new Marker({ element, anchor }).setLngLat([lon, lat]).addTo(map)
    return () => { marker.remove() }
  }, [map, lon, lat, anchor])
  useEffect(() => { element.style.zIndex = front ? '1' : '' }, [front])
  return createPortal(children, element)
}
