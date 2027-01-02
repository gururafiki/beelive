// Numbers that together make a whole, such as religions: 20 people or homes, mixed as they are in the area, or a pie chart
import type { ReactNode } from 'react'
import { Pressable, useWindowDimensions, View } from 'react-native'
import Animated, { useReducedMotion } from 'react-native-reanimated'
import { useView } from '@/choices'
import { data, type Level } from '@/data'
import { cn } from '@/lib/utils'
import { metric } from '@/search'
import { Drawing } from '@/street/Drawing'
import { wrap } from '@/street/svg'
import { colours, picture, pie, SIGN, sign, usual, WIDTH, type Part } from '@/street/twenty'
import { explain } from '@/words'
import { Actions, Chips, COLUMN, topic as at, useKept, useWide } from './parts'
import { Text } from './ui/text'

const COME = { animationName: { from: { transform: [{ translateY: 70 }] }, '70%': { transform: [{ translateY: -5 }] }, to: { transform: [{ translateY: 0 }] } }, animationDuration: '600ms' } as const
const HOP = { animationName: { '35%': { transform: [{ translateY: -9 }] }, '70%': { transform: [{ translateY: 0 }] }, '85%': { transform: [{ translateY: -3 }] }, to: { transform: [{ translateY: 0 }] } }, animationDuration: '500ms' } as const
const percent = (share: number) => (share && share < 0.5 ? '<1%' : `${Math.round(share)}%`)
const useRoom = () => Math.min(useWide() ? COLUMN : 600, useWindowDimensions().width) - 40 // the page without its margins

type Place = { level: Level; area: number }

// All topics of a section. What you choose here counts for all sections.
export function Wholes({ group, ...place }: Place & { group: string }) {
  const { view } = useView(), { wholes } = data.catalogue, topics = Object.keys(wholes).filter((topic) => wholes[topic].group === group)
  return topics.length > 0 && (
    <View>
      <Chips options={[{ key: 'pictures', name: 'Pictures' }, { key: 'pies', name: 'Pie charts' }]} value={view} onChange={(view) => useView.setState({ view })} />
      <Text variant="soft" className="mb-3 mt-2">{view === 'pies' ? 'A whole pie is all people or all homes here. Tap a name to see more.' : '20 people or homes, mixed as they really are here. Tap a group to see more.'}</Text>
      {topics.map((topic) => <Whole key={topic} topic={topic} pies={view === 'pies'} {...place} />)}
    </View>
  )
}

function Whole({ topic, pies, level, area }: Place & { topic: string; pies: boolean }) {
  const [lit, light] = useKept<number | undefined>(topic, undefined), { name, parts: names, ordered } = data.catalogue.wholes[topic], share = (id: string) => data[level].values[id][area] ?? 0
  const ids = Object.keys(names), fills = colours(ids, ordered), parts = ids.map((id, at) => ({ id, share: share(id), fill: fills[at] })), like = usual(share), tap = (at: number) => light(at === lit ? undefined : at)
  // On a small phone the names need a second row, or a smaller pie next to them
  const room = useRoom(), columns = ids.length > (room < 335 ? 4 : 7) ? Math.ceil(ids.length / 2) : ids.length, size = Math.min(128, room - 203)
  const row = (at: number, className: string, children: ReactNode) => (
    <Pressable key={at} role="button" aria-pressed={at === lit} aria-label={`${name}, ${names[ids[at]]}: ${percent(parts[at].share)} here, ${percent(metric(ids[at]).average!)} in all areas`} onPress={() => tap(at)}
      className={cn('transition-colors', className, at === lit && 'bg-mint')} style={!pies && { width: `${100 / columns}%` }}>{children}</Pressable>
  )
  return (
    <View ref={at(name)} className="mb-3 border-t border-line pt-2.5">
      <View className="mb-1.5 flex-row items-end justify-between">
        <Text className="font-strong text-[16px] leading-[1.25]">{name}</Text>
        <Text variant="soft" className="text-[12.5px]"><Text className="font-strong text-[12.5px] text-ink">here</Text>  all areas</Text>
      </View>
      {pies ? (
        <View className="flex-row items-center gap-3">
          <Drawing xml={wrap(size, size, [0, 0, 100, 100], pie(parts, lit))} width={size} height={size} />
          <View className="flex-1">
            {parts.map(({ id, share, fill }, at) => row(at, 'min-h-7 flex-row items-center gap-1.5 rounded-lg px-1', <>
              <View className="size-3 rounded-[4px]" style={{ backgroundColor: fill }} />
              <Text className="flex-1 text-[14px] leading-[1.1]">{names[id]}</Text>
              <Text className="font-strong text-[14px] leading-[1.2]">{percent(share)}</Text>
              <Text className="w-[34px] text-right text-[13px] leading-[1.2] text-soft">{percent(metric(id).average!)}</Text>
            </>))}
          </View>
        </View>
      ) : (
        <>
          <Twenty topic={topic} parts={parts} like={like} lit={lit} onPress={tap} />
          <View className={cn('mt-1 flex-row flex-wrap', columns === 6 && '-mx-3')}>
            {parts.map((part, at) => row(at, 'items-center rounded-xl px-px pb-1 pt-1.5', <>
              <View className="overflow-hidden rounded-[10px]"><Drawing xml={wrap(36, 36, SIGN, sign(topic, part, like))} width={36} height={36} /></View>
              <Text numberOfLines={2} className={cn('self-stretch py-1 text-center text-[12.5px] leading-[1.1]', columns === 6 && 'text-[12px]')}>{names[part.id]}</Text>
              <Text className="mt-auto font-strong text-[15px] leading-[1.2]">{percent(part.share)}</Text>
              <Text className="text-[13px] leading-[1.2] text-soft">{percent(metric(part.id).average!)}</Text>
            </>))}
          </View>
        </>
      )}
      {lit != null && (
        <View aria-live="polite" className="mt-2 gap-2 rounded-[18px] bg-mint px-4 py-3">
          <Text className="font-strong text-[17px] leading-[1.25] text-brand">{metric(ids[lit]).name}: {parts[lit].share}%</Text>
          <Text variant="body">In all areas together it is {metric(ids[lit]).average}%. <Text variant="soft">{explain(ids[lit])}</Text></Text>
          <Actions id={ids[lit]} variant="white" />
        </View>
      )}
    </View>
  )
}

// The group that you tapped hops, while all others step back
function Twenty({ topic, parts, like, lit, onPress }: { topic: string; parts: Part[]; like: string; lit?: number; onPress: (part: number) => void }) {
  const width = useRoom(), still = useReducedMotion()
  const { height, twenty, rows, behind, front } = picture(topic, parts, like), tall = (height * width) / WIDTH
  const layer = (art: string) => <Drawing xml={wrap(width, tall, [0, 0, WIDTH, height], art)} width={width} height={tall} />
  return (
    <View className="overflow-hidden rounded-[18px]">
      {layer(behind)}
      <Animated.View className={cn('absolute inset-0 transition-opacity duration-300', lit != null && 'opacity-25')} style={!still && COME}>{layer(front((part) => part !== lit))}</Animated.View>
      {lit != null && <Animated.View key={lit} className="absolute inset-0" style={!still && HOP}>{layer(front((part) => part === lit))}</Animated.View>}
      <View aria-hidden className="absolute inset-0 flex-row flex-wrap">
        {twenty.map((part, at) => <Pressable key={at} tabIndex={-1} onPress={() => onPress(part)} style={{ width: `${5 * rows}%`, height: `${100 / rows}%` }} />)}
      </View>
    </View>
  )
}
