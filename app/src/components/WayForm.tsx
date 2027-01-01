// How long may the way home take? You pull a train, and the bars show how many areas each station has.
import { router } from 'expo-router'
import Plus from 'lucide-react-native/icons/plus'
import X from 'lucide-react-native/icons/x'
import { Pressable, View } from 'react-native'
import { setPlace, useChoices } from '@/choices'
import { station, type Changes as Often } from '@/data'
import { cn } from '@/lib/utils'
import { ANY_DISTANCE, search, wayHome, type Choices } from '@/search'
import { Drawing } from '@/street/Drawing'
import { svg } from '@/street/svg'
import { areas, count } from '@/words'
import { Bars, Chips } from './parts'
import { Slider } from './Slider'
import { Button } from './ui/button'
import { Icon } from './ui/icon'
import { Text } from './ui/text'

const MINUTES = [...Array.from({ length: 16 }, (_, step) => 15 + step * 5), ANY_DISTANCE], LAST = MINUTES.length - 1
export const BANDS = [15, 30, 45, 60, 75, 90], SHADES = ['#0F4C43', '#1F7A68', '#4E9C8A', '#7FBBAC', '#ABD3C7', '#CFE6DE']
const FILLS = ['bg-[#0F4C43]', 'bg-[#1F7A68]', 'bg-[#4E9C8A]', 'bg-[#7FBBAC]', 'bg-[#ABD3C7]', 'bg-[#CFE6DE]']
const RAILS = '<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="12"><defs><pattern id="ties" width="9" height="12" patternUnits="userSpaceOnUse"><rect x="2" y="2" width="4" height="8" rx="1" fill="#B9A68F"/></pattern></defs>'
  + '<rect width="1400" height="12" fill="url(#ties)"/><rect y="3" width="1400" height="2.2" fill="#54666A"/><rect y="7.5" width="1400" height="2.2" fill="#54666A"/></svg>'

export const wayText = (minutes: number) => (minutes && minutes < ANY_DISTANCE ? `up to ${minutes} min` : 'any distance')

// The areas that have everything else you want, and the minutes to them
export function reachable(choices: Choices) {
  const [first, ...others] = choices.places, { misses } = search({ ...choices, places: [{ ...first, minutes: 0 }, ...others] }), way = wayHome(first, choices.level)
  return misses.map((missed, area) => (missed && !missed.length ? (way[area] ?? ANY_DISTANCE) : null))
}

export function Train() {
  const choices = useChoices(), at = MINUTES.indexOf(choices.places[0].minutes || ANY_DISTANCE), bars = MINUTES.map(() => 0)
  for (const way of reachable(choices)) if (way != null) bars[MINUTES.findIndex((minutes) => way <= minutes || minutes === ANY_DISTANCE)]++
  const upTo = (step: number) => bars.slice(0, step + 1).reduce((sum, n) => sum + n, 0)
  return (
    <View>
      <Bars values={bars} height={40} gap={3} fill={(step) => (step > at ? 'bg-pale' : FILLS.at(BANDS.findIndex((band) => MINUTES[step] <= band))!)} />
      <View className="h-[30px]">
        <View className="absolute -inset-x-5 top-[17px] h-3 overflow-hidden"><Drawing xml={RAILS} width={1400} height={12} /></View>
        <View className="absolute -top-[3px] transition-all duration-300" style={{ left: `${(at / LAST) * 100}%`, marginLeft: -14 - (at / LAST) * 44 }}><Drawing xml={svg('little_train')} width={72} height={28} /></View>
        <View className="absolute inset-x-0 -top-2"><Slider bare value={at} max={LAST} label="Way home, at most" text={wayText(MINUTES[at])} onChange={(step) => setPlace(0, { minutes: MINUTES[step] })} /></View>
      </View>
      <View className="mt-1 h-9">
        {[0, 3, 6, 9, 12, at === 15 ? 15 : LAST].map((step) => (
          <View key={step} className="absolute w-14 items-center" style={{ left: `${((step + 0.5) / MINUTES.length) * 100}%`, marginLeft: -28 }}>
            <Text className={cn('text-[14.5px] leading-[1.15] text-soft', step === at && 'font-strong text-brand')}>{step === LAST ? 'Any' : MINUTES[step]}</Text>
            <Text variant="soft" className="text-[12.5px] leading-[1.15]">{count(upTo(step))}</Text>
          </View>
        ))}
      </View>
    </View>
  )
}

// How often would you change trains or buses?
const OFTEN: { key: Often | 'any'; name: string }[] = [{ key: 'any', name: 'Any' }, { key: 'one_change', name: 'At most 1' }, { key: 'direct', name: 'Direct' }]
export function Changes({ place, pale }: { place: number; pale?: string }) {
  const choices = useChoices(), { places, level } = choices, { changes = 'any' } = places[place], such = (key: Often | 'any') => ({ changes: key === 'any' ? undefined : key })
  const fitting = (key: Often | 'any') => areas(search({ ...choices, places: places.map((one, at) => (at === place ? { ...one, ...such(key) } : one)) }).all, level)
  return (
    <View className="gap-1.5">
      <Text variant="head" className={cn(place > 0 && 'text-[15px]')}>Changes on the way</Text>
      <Chips pale={pale} options={OFTEN.map(({ key, name }) => ({ key, name, more: fitting(key) }))} value={changes} onChange={(key) => setPlace(place, such(key))} />
      {changes !== 'any' && <Text variant="soft">{changes === 'direct' ? 'One train or bus' : 'Two trains or buses at most'}, and up to 15 minutes on foot at each end, for at least half of the homes.</Text>}
    </View>
  )
}

export const Change = ({ place }: { place: number }) => (
  <Pressable role="button" aria-label={place === 1 ? 'Change the station' : 'Change the second station'} onPress={() => router.push(`/station/${place}`)} className="min-h-11 justify-center"><Text className="font-strong text-[16px] text-brand underline">Change</Text></Pressable>
)

// Somebody else may come home from another place
export function SecondPlace() {
  const second = useChoices().places[1]
  if (!second) return (
    <Pressable role="button" onPress={() => router.push('/station/2')} className="min-h-11 flex-row items-center justify-between gap-2.5">
      <View className="shrink"><Text variant="head">Someone else travels too?</Text><Text variant="soft">Add a second place. An area then has to be close enough to both.</Text></View>
      <View className="size-11 items-center justify-center rounded-full bg-mint"><Icon as={Plus} strokeWidth={2.6} /></View>
    </Pressable>
  )
  return (
    <View className="rounded-2xl bg-mint pb-2.5 pl-3.5 pr-1.5 pt-1">
      <View className="flex-row items-center justify-between">
        <View className="shrink flex-row items-center gap-3"><Text variant="head" className="shrink">And from {station(second.station)!.name}, at most</Text><Change place={2} /></View>
        <Button variant="mint" size="round" aria-label="Remove the second place" onPress={() => setPlace(1)}><Icon as={X} strokeWidth={2.6} /></Button>
      </View>
      <Chips className="pr-2" pale="bg-white" options={[30, 45, 60, 75, ANY_DISTANCE].map((n) => ({ key: n, name: n === ANY_DISTANCE ? 'Any' : `${n}`, more: n === ANY_DISTANCE ? '' : 'min' }))} value={second.minutes} onChange={(minutes) => setPlace(1, { minutes })} />
      <View className="mt-2 pr-2"><Changes place={1} pale="bg-white" /></View>
    </View>
  )
}
