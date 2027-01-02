// A map with coloured areas and pins on phones. AreaMap.web.tsx is the one for the browser.
import { Camera, GeoJSONSource, Layer, Map, Marker, type CameraRef } from '@maplibre/maplibre-react-native'
import { useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { data, station, website } from '@/data'
import { cn } from '@/lib/utils'
import { mapLook } from './mapLook'
import { freePins, HomePin, StationPin, ZoomButtons, type MapProps } from './mapParts'

// At least this much is in view, in degrees to each side. Otherwise three areas next to each other would fill the map.
const AROUND = [0.03, 0.02]

export function AreaMap(props: MapProps) {
  const { level, colours, fit, space, from, picked = [], still, buttons, onPick } = props, { id, name, centre } = data[level], start = station(from)!
  const camera = useRef<CameraRef>(null), [look, setLook] = useState<Awaited<ReturnType<typeof mapLook>>>(), [zoom, setZoom] = useState<number>()
  useEffect(() => { mapLook().then(setLook) }, [])
  // The colour of each area, or what "all" coloured ones have in common
  const paint = (all?: string): any => (colours.some(Boolean) ? ['match', ['get', 'id'], ...colours.flatMap((colour, area) => (colour ? [id[area], all ?? colour] : [])), 'transparent'] : 'transparent')
  const [west, south, east, north] = [Math.min, Math.max].flatMap((end) => [0, 1].map((at) => end(...fit.map((point) => point[at])) + (end === Math.min ? -1 : 1) * AROUND[at]))
  return (
    <View className={cn('absolute inset-0 bg-[#F6F3EA]', still && 'pointer-events-none')}>
      {look && <Map mapStyle={look as any} style={StyleSheet.absoluteFill} androidView={still ? 'texture' : 'surface'} aria-label="Map" attribution={false} logo={false} compass={false} touchRotate={false} touchPitch={false}
        onRegionDidChange={({ nativeEvent }) => setZoom(nativeEvent.zoom)}>
        <Camera ref={camera} bounds={fit.length ? [west, south, east, north] : [-0.75, 51.2, 0.45, 51.8]} padding={space} duration={zoom ? 800 : 0} />
        <GeoJSONSource key={level} data={website(`data/${level}.geojson`)} hitbox={{ top: 0, right: 0, bottom: 0, left: 0 }} onPress={({ nativeEvent: { features } }) => onPick?.(id.indexOf(features[0].properties!.id))}>
          <Layer type="fill" paint={{ 'fill-color': paint(), 'fill-opacity': 0.86 }} />
          <Layer type="line" paint={{ 'line-color': paint('#fff') }} />
          <Layer type="line" filter={['in', ['get', 'id'], ['literal', picked.map((area) => id[area])]]} layout={{ 'line-join': 'round' }} paint={{ 'line-color': '#0B2F2A', 'line-width': 3.2 }} />
        </GeoJSONSource>
        {zoom && <Marker lngLat={[start.lon, start.lat]}><StationPin name={start.name} /></Marker>}
        {zoom && freePins(props, zoom).map(({ area, home }) => (
          <Marker key={id[area]} lngLat={centre[area]} anchor="bottom" style={{ zIndex: picked.includes(area) ? 1 : 0 }}>
            <HomePin name={name[area]} home={home} on={picked.includes(area)} onPress={() => onPick?.(area)} />
          </Marker>
        ))}
      </Map>}
      {buttons && zoom && <ZoomButtons at={buttons} zoom={(by) => camera.current?.zoomTo(zoom + by)} />}
    </View>
  )
}
