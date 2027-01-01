// How you choose a wish depends on what it counts: things, homes, years, or a number on a scale.
import { Pressable, View } from 'react-native'
import { choose, setWish, useChoices } from '@/choices'
import { data } from '@/data'
import { cn } from '@/lib/utils'
import { isFact, metric, options, scale, search, wish } from '@/search'
import { Drawing } from '@/street/Drawing'
import { several } from '@/street/svg'
import { amount, areas, between } from '@/words'
import { DRAWN, nameOf } from '@/wishes'
import { TenHouses } from './Houses'
import { Bars, Chips } from './parts'
import { RangeSlider } from './Slider'
import { Text } from './ui/text'

export function WishOptions({ id }: { id: string }) {
  const choices = useChoices(), { wishes, level } = choices, { unit, at_least, good } = metric(id), chosen = wishes[id]
  const list = options(id).map((option) => ({ ...option, areas: areas(search({ ...choices, wishes: { ...wishes, [id]: option.key } }).all, level) }))
  const pick = (key: string) => setWish(id, key === chosen ? undefined : key)

  if (id === 'change') return (
    <View className="gap-2">
      <Text variant="head">Over how many years?</Text>
      <Chips options={data.catalogue.search.change.years!.map((n) => ({ key: n, name: `${n}`, more: areas(search({ ...choices, years: n, wishes: { ...wishes, change: 'up' } }).all, level) }))}
        value={chosen ? choices.years : undefined} onChange={(n) => { choose({ years: n }); setWish(id, 'up') }} />
    </View>
  )

  const picture = DRAWN[id]?.tile[0][0]
  if (at_least && picture) return (
    <View className="flex-row gap-2.5">
      {list.map(({ key, name, areas }, at) => (
        <Card key={key} on={key === chosen} onPress={() => pick(key)} className="flex-1 items-center px-1 pb-2.5 pt-2">
          <Drawing xml={several(picture, at + 1)} width={104} height={72} />
          <Text className="mt-1.5 font-strong leading-[1.2]">{name}</Text><Text variant="soft">{areas}</Text>
        </Card>
      ))}
    </View>
  )
  if (unit === 'homes' && !at_least && good === 'high') return (
    <View className="gap-2.5">
      {list.map(({ key, name, areas, low }) => (
        <Card key={key} on={key === chosen} onPress={() => pick(key)} className="px-4 py-3">
          <View className="mb-2 flex-row justify-between"><Text className="font-strong leading-[1.2]">{name} <Text variant="soft">at least {low! / 10} of 10</Text></Text><Text variant="soft">{areas}</Text></View>
          <TenHouses lit={low! / 10} size={26} />
        </Card>
      ))}
    </View>
  )
  // A number on a scale has a slider. Where more is better or worse, there are ready-made choices as well.
  return (
    <View className="gap-3">
      {list.some(({ key }) => ['above', 'below'].includes(key)) && <Scale id={id} />}
      {!isFact(id) && <Chips options={list.map(({ key, name, areas }) => ({ key, name, more: areas }))} value={chosen} onChange={pick} />}
    </View>
  )
}

const Card = ({ on, className, ...props }: { on: boolean; className: string; onPress: () => void; children: React.ReactNode }) => (
  <Pressable role="button" aria-pressed={on} className={cn('rounded-[18px] border-[3px] transition-colors', on ? 'border-brand bg-white' : 'border-[#eef4f1] bg-[#f4f9f7]', className)} {...props} />
)

// The bars show how many areas have each value, and the dark ones fit. Facts have a handle at both ends, everything else only
// where it gets worse: crime "at most", school results "at least".
const BARS = 25
function Scale({ id }: { id: string }) {
  const choices = useChoices(), chosen = choices.wishes[id], { good } = metric(id), { min, max, step, average } = scale(id), limits = chosen ? wish(id, chosen, choices) : undefined
  const inside = (value?: number) => value == null ? undefined : Math.max(min, Math.min(max, value)), low = inside(limits?.low) ?? min, high = inside(limits?.high) ?? max
  const bars = Array<number>(BARS).fill(0), width = (max - min) / BARS, part = (value: number) => `${(value / (max - min)) * 100}%` as const, short = (value: number) => amount(id, value)[0]
  for (const value of data.wards.values[id]) if (value != null) bars[Math.max(0, Math.min(BARS - 1, Math.floor((value - min) / width)))]++
  return (
    <View>
      <View className="h-8 flex-row items-center justify-between"><Text variant="head">{good ? 'Your limit' : 'How many?'}</Text><Text testID="range" variant="big">{limits ? between(limits) : 'any'}</Text></View>
      <View className="px-[13px]"><Bars values={bars} height={44} fill={(bar) => { const middle = min + (bar + 0.5) * width; return middle >= low && middle <= high ? 'bg-bar' : 'bg-pale' }} /></View>
      <View className="-mx-0.5 -mb-1.5 -mt-5">
        <View className="absolute inset-x-[2px] top-5 h-[5px] rounded-full bg-line px-[13px]"><View className="h-[5px] rounded-full bg-brand" style={{ marginLeft: part(low - min), width: part(high - low) }} /></View>
        <RangeSlider low={low} high={high} min={min} max={max} step={step} ends={good === 'high' ? 'low' : good === 'low' ? 'high' : 'both'} label={nameOf(id)} text={(value) => amount(id, value)[1]}
          onChange={(from, to) => setWish(id, from > min || to < max ? `${from > min ? from : ''}..${to < max ? to : ''}` : undefined)} />
      </View>
      <View className="flex-row justify-between">
        <Text variant="soft">{short(min)}{good === 'high' && ' and less'}</Text><Text variant="soft">Average: {short(average)}</Text><Text variant="soft">{short(max)}{good === 'low' && ' and more'}</Text>
      </View>
    </View>
  )
}
