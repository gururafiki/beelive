// What the map in the browser and the one on phones share
import Minus from 'lucide-react-native/icons/minus'
import Plus from 'lucide-react-native/icons/plus'
import Train from 'lucide-react-native/icons/train-front'
import { Platform, Pressable, View, type ViewStyle } from 'react-native'
import { data, station, type Level } from '@/data'
import { cn } from '@/lib/utils'
import { Drawing } from '@/street/Drawing'
import { homeIn } from '@/street/svg'
import { Icon } from './ui/icon'
import { Text } from './ui/text'

export type Point = [lon: number, lat: number]
export type Pin = { area: number; home: string }
export type MapProps = {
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

// Pins and their names never cover each other or the station. Zoom in to see more of them.
export function freePins({ level, from, pins = [], picked = [] }: MapProps, zoom: number) {
  const { name, centre } = data[level], start = station(from)!, size = 512 * 2 ** zoom, taken: number[][] = []
  const isFree = (name: string, [lon, lat]: Point, above: number, below: number, always: boolean) => {
    const x = (size * lon) / 360, y = (-size * Math.atanh(Math.sin((lat * Math.PI) / 180))) / (2 * Math.PI), half = Math.max(27, name.length * 3.9)
    const [left, top, right, bottom] = [x - half, y - above, x + half, y + below]
    const free = always || taken.every((box) => left > box[2] || right < box[0] || top > box[3] || bottom < box[1])
    if (free) taken.push([left, top, right, bottom])
    return free
  }
  isFree(start.name, [start.lon, start.lat], 24, 24, true)
  return pins.filter(({ area }) => isFree(name[area], centre[area], 62, 0, picked.includes(area)))
}

export const StationPin = ({ name }: { name: string }) => (
  <View className="pointer-events-none items-center">
    <View className="size-[30px] items-center justify-center rounded-full border-[2.5px] border-white bg-ink"><Icon as={Train} className="size-4 text-white" /></View>
    <Name>{name}</Name>
  </View>
)

export const HomePin = ({ name, home, on, onPress }: { name: string; home: string; on: boolean; onPress: () => void }) => (
  <Pressable role="button" aria-label={name} aria-pressed={on} onPress={onPress} className="items-center">
    <View className={cn('items-center justify-end overflow-hidden rounded-full border-[2.5px] border-white bg-[#BFE3EC] shadow-md', on ? 'size-[54px] border-brand' : 'size-11')}>
      <View className="absolute inset-x-0 bottom-0 h-1/4 bg-[#E9DFCF]" />
      <View className="mb-1"><Drawing xml={homeIn(home, 44, on ? 38 : 30, true)} width={44} height={on ? 38 : 30} /></View>
    </View>
    <Name>{name}</Name>
  </Pressable>
)

const GLOW = Platform.select({ web: { textShadow: '0 0 3px #fff, 0 0 3px #fff, 0 0 4px #fff, 0 0 5px #fff' }, default: { textShadowColor: '#fff', textShadowRadius: 6 } })
const Name = ({ children }: { children: string }) => <Text numberOfLines={1} className="mt-0.5 font-strong text-[13px] leading-[1.15]" style={GLOW}>{children}</Text>

export const ZoomButtons = ({ at, zoom }: { at: ViewStyle; zoom: (by: number) => void }) => (
  <View className="absolute flex-row rounded-[18px] bg-white shadow-[0_4px_14px_#1e2f331f]" style={at}>
    <Pressable role="button" aria-label="Zoom out" onPress={() => zoom(-1)} className="size-11 items-center justify-center"><Icon as={Minus} strokeWidth={2.5} /></Pressable>
    <Pressable role="button" aria-label="Zoom in" onPress={() => zoom(1)} className="size-11 items-center justify-center"><Icon as={Plus} strokeWidth={2.5} /></Pressable>
  </View>
)
