// A map with coloured areas and pins, in the browser. Phones will get their own version of this file.
import { LngLatBounds, Map as MapLibre, Marker, setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import Minus from 'lucide-react-native/icons/minus'
import Plus from 'lucide-react-native/icons/plus'
import Train from 'lucide-react-native/icons/train-front'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Pressable, View, type ViewStyle } from 'react-native'
import { data, station, type Level } from '@/data'
import { cn } from '@/lib/utils'
import { Drawing } from '@/street/Drawing'
import { homeIn } from '@/street/svg'
import { mapLook } from './mapLook'
import { Icon } from './ui/icon'
import { Text } from './ui/text'

type Point = [lon: number, lat: number]
export type Pin = { area: number; home: string }
type Props = {
  level: Level
  colours: (string | null)[] // one for each area. Without a colour, it stays empty
  fit: Point[] // what has to be in view
  space: { top: number; bottom: number; left: number; right: number } // covered by buttons and cards
  from: string // the station where the way home starts
  pins?: Pin[]
  picked?: number[] // the areas with a line around them
  still?: boolean // only a picture, nothing to move or tap
  buttons?: ViewStyle // where the two zoom buttons are
  onPick?: (area: number) => void
}

const LEVELS: Level[] = ['wards', 'boroughs']
setWorkerUrl('/maplibre-gl-worker.mjs')

export function AreaMap({ level, colours, fit, space, from, pins = [], picked = [], still, buttons, onPick }: Props) {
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
          one!.addSource(level, { type: 'geojson', data: `/data/${level}.geojson`, promoteId: 'id' })
          const coloured = ['to-boolean', ['feature-state', 'colour']]
          one!.addLayer({ id: level, source: level, type: 'fill', paint: { 'fill-color': ['coalesce', ['feature-state', 'colour'], '#fff'], 'fill-opacity': ['case', coloured, 0.86, 0] } as any })
          one!.addLayer({ id: `${level}-line`, source: level, type: 'line', paint: { 'line-color': '#fff', 'line-opacity': ['case', coloured, 1, 0] } as any })
          one!.addLayer({ id: `${level}-picked`, source: level, type: 'line', layout: { 'line-join': 'round' }, filter: ['==', ['get', 'id'], ''], paint: { 'line-color': '#0F4C43', 'line-width': 3.2 } })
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

  // Pins and their names never cover each other or the station. Zoom in to see more of them.
  const start = station(from)!, taken: number[][] = []
  const isFree = (name: string, at: Point, above: number, below: number, always: boolean) => {
    const { x, y } = map!.project(at), half = Math.max(27, name.length * 3.9), [left, top, right, bottom] = [x - half, y - above, x + half, y + below]
    const free = always || taken.every((box) => left > box[2] || right < box[0] || top > box[3] || bottom < box[1])
    if (free) taken.push([left, top, right, bottom])
    return free
  }
  if (map) isFree(start.name, [start.lon, start.lat], 24, 24, true)
  const shown = map ? pins.filter(({ area }) => isFree(data[level].name[area], data[level].centre[area], 62, 0, picked.includes(area))) : []
  return (
    <View className="absolute inset-0 bg-[#F6F3EA]">
      <div ref={box} role="region" aria-label="Map" style={{ position: 'absolute', inset: 0 }} />
      {map && <Spot map={map} at={[start.lon, start.lat]} anchor="center">
        <View className="pointer-events-none items-center">
          <View className="size-[30px] items-center justify-center rounded-full border-[2.5px] border-white bg-ink"><Icon as={Train} className="size-4 text-white" /></View>
          <Name>{start.name}</Name>
        </View>
      </Spot>}
      {map && shown.map(({ area, home }) => (
        <Spot key={data[level].id[area]} map={map} at={data[level].centre[area]} anchor="bottom" front={picked.includes(area)}>
          <Pressable role="button" aria-label={data[level].name[area]} aria-pressed={picked.includes(area)} onPress={() => onPick?.(area)} className="items-center">
            <View className={cn('items-center justify-end overflow-hidden rounded-full border-[2.5px] border-white bg-[#BFE3EC] shadow-md', picked.includes(area) ? 'size-[54px] border-brand' : 'size-11')}>
              <View className="absolute inset-x-0 bottom-0 h-1/4 bg-[#E9DFCF]" />
              <View className="mb-1"><Drawing xml={homeIn(home, 44, picked.includes(area) ? 38 : 30, true)} width={44} height={picked.includes(area) ? 38 : 30} /></View>
            </View>
            <Name>{data[level].name[area]}</Name>
          </Pressable>
        </Spot>
      ))}
      {buttons && map && <View className="absolute flex-row rounded-[18px] bg-white shadow-[0_4px_14px_#1e2f331f]" style={buttons}>
        <Pressable role="button" aria-label="Zoom out" onPress={() => map.zoomOut()} className="size-11 items-center justify-center"><Icon as={Minus} strokeWidth={2.5} /></Pressable>
        <Pressable role="button" aria-label="Zoom in" onPress={() => map.zoomIn()} className="size-11 items-center justify-center"><Icon as={Plus} strokeWidth={2.5} /></Pressable>
      </View>}
    </View>
  )
}

const GLOW = '0 0 3px #fff, 0 0 3px #fff, 0 0 4px #fff, 0 0 5px #fff'
const Name = ({ children }: { children: string }) => <Text numberOfLines={1} className="mt-0.5 font-strong text-[13px] leading-[1.15]" style={{ textShadow: GLOW } as any}>{children}</Text>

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
