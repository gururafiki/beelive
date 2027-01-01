// Two areas next to each other, and what the dearer one gives you for its price
import { router, useLocalSearchParams } from 'expo-router'
import Left from 'lucide-react-native/icons/chevron-left'
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useChoices } from '@/choices'
import { goBack } from '@/components/Header'
import { TinyHouses } from '@/components/Houses'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'
import { data, find } from '@/data'
import { cn } from '@/lib/utils'
import { metric, search } from '@/search'
import { Drawing } from '@/street/Drawing'
import { ofArea } from '@/street/pictures'
import { still } from '@/street/svg'
import { DRAWN } from '@/wishes'
import { count, fact, marks, pounds, withPrice, type Mark } from '@/words'

const FACTS = ['crime', 'tube', 'park', 'quiet', 'primary_results'] // these also help to choose
const NAMES: Record<string, string> = { crime: 'Crimes per 1,000', primary_results: 'Results at age 11', change: 'Price trend', gardens: 'Gardens', clean_air: 'Clean air' } // a name that fits any number
const SAME: Record<string, number> = { pounds: 7500, minutes: 1 } // a smaller difference doesn't matter. For all other numbers it is 2

export default function Compare() {
  const { id, with: other } = useLocalSearchParams<{ id: string; with?: string }>(), own = useChoices(), { level, area } = find(id, own.level), choices = { ...own, level }, result = search(choices)
  const { top, bottom } = useSafeAreaInsets(), width = (Math.min(420, useWindowDimensions().width) - 52) / 2, { name, borough, id: ids } = data[level]
  const others = result.list.filter((one) => one !== area).slice(0, 12), rival = other && ids.includes(other) && other !== id ? ids.indexOf(other) : others[0], next = others[(others.indexOf(rival) + 1) % others.length]
  if (rival == null) return <View className="flex-1 gap-3 bg-white px-5" style={{ paddingTop: top + 20 }}><Text variant="title">Only one street</Text><Text variant="body">No other area has your must-haves. Loosen one of them to compare.</Text><Button onPress={() => router.push('/list')}><Text>Your wishes</Text></Button></View>

  const wishes = withPrice(result.wishes), two = [area, rival], all = two.map((one) => marks(choices, result, one, wishes))
  const lines = two.map((one, side) => [...all[side], ...marks(choices, result, one, FACTS.filter((id) => !wishes.some((wish) => wish.id === id)).slice(0, Math.max(0, 9 - wishes.length)).map(fact))])
  return (
    <View className="flex-1 bg-white">
      <View className="flex-row items-center justify-between px-5 pb-2" style={{ paddingTop: top + 10 }}>
        <View className="flex-row items-center gap-3">
          <Button variant="mint" size="round" aria-label="Back" onPress={() => goBack(`/area/${id}`)}><Icon as={Left} strokeWidth={2.4} className="size-6" /></Button>
          <Text variant="title" className="text-[27px]">Which street?</Text>
        </View>
        {others.length > 1 && <Pressable role="button" onPress={() => router.setParams({ with: ids[next] })} className="min-h-11 justify-center"><Text className="font-strong text-[16px] text-brand underline">Another one</Text></Pressable>}
      </View>
      <ScrollView className="flex-1" contentContainerClassName="px-5 pb-4" showsVerticalScrollIndicator={false}>
        <View className="mb-2.5 flex-row gap-3">
          {two.map((one, side) => (
            <Pressable key={side} role="link" aria-label={`Open ${name[one]}`} onPress={() => router.push(`/area/${ids[one]}`)} style={{ width }}>
              <View className="overflow-hidden rounded-[18px] bg-gradient-to-b from-[#8FD0E6] to-[#DDF1F2]"><Drawing xml={still(ofArea(choices, result, one, { note: '' }), { width, height: 110, ground: 88, tall: 66, least: 0.34, most: 0.8 })} width={width} height={110} /></View>
              <Text numberOfLines={1} className="mt-1.5 font-heading text-[18px] leading-[1.2]">{name[one]}</Text>
              {level === 'wards' && <Text variant="soft" numberOfLines={1}>{borough[one]}</Text>}
              <Text className="mb-1 font-strong text-[14px] leading-[1.25]">{all[side].filter(({ good }) => good).length} of {all[side].length} wishes</Text>
              <TinyHouses marks={all[side]} width={width} most={22} />
            </Pressable>
          ))}
        </View>
        {lines[0].map((left, at) => {
          const right = lines[1][at], best = better(left, right)
          return (
            <View key={left.id} className="min-h-[43px] flex-row items-center justify-between border-t border-line py-[3px]">
              <Value mark={left} best={best < 0} />
              <View className="shrink flex-row items-center gap-1.5 px-1"><Icon as={left.icon} className="size-[18px]" /><Text variant="soft" numberOfLines={2} className="shrink text-[14.5px]">{NAMES[left.id] ?? left.name}</Text></View>
              <Value mark={right} best={best > 0} />
            </View>
          )
        })}
      </ScrollView>
      <Question two={two} lines={lines} names={name} ids={ids} bottom={bottom} />
    </View>
  )
}

// Below 0 the left one is better, above 0 the right one
function better({ id, number: left }: Mark, { number: right }: Mark) {
  const { unit, good } = metric(id)
  if (left == null || right == null || !good || Math.abs(left - right) <= (SAME[unit] ?? 2)) return 0
  return (left - right) * (good === 'low' ? 1 : -1)
}

const Value = ({ mark: { id, number, value, good }, best }: { mark: Mark; best: boolean }) => (
  <View className={cn('w-[88px] items-center rounded-xl border-[1.5px] border-transparent py-[5px]', best && 'bg-[#cde7dc]', !good && 'border-dashed border-[#c9822b]')}><Text numberOfLines={1} className={cn('leading-[1.2]', best && 'font-strong', !good && 'text-warn')}>{id === 'price' && number && number < 1e6 ? pounds(number) : value}</Text></View>
)

function Question({ two, lines, names, ids, bottom }: { two: number[]; lines: Mark[][]; names: string[]; ids: string[]; bottom: number }) {
  const [a, b] = lines.map(([price]) => price.number ?? 0), dear = a >= b ? 0 : 1, gap = Math.abs(a - b), same = gap <= SAME.pounds || !a || !b, [more, less] = [lines[dear], lines[1 - dear]]
  // First the shorter way, then the wishes that only the dearer one has, and then where it is clearly better
  const pairs = more.map((one, at) => ({ one, other: less[at], ahead: better(one, less[at]) < 0 })), gain = (list: typeof pairs) => list.flatMap(({ one }) => DRAWN[one.id]?.gain ?? [])
  const gains = [...new Set([
    ...pairs.filter(({ one, ahead }) => ahead && one.id.startsWith('to_')).map(({ one, other }) => `${other.number! - one.number!} minutes less travel`),
    ...gain(pairs.filter(({ one, other }) => one.good && !other.good)),
    ...gain(pairs.filter(({ one, other, ahead }) => ahead && FACTS.includes(one.id) && Math.abs(one.number! - other.number!) >= 6)),
  ])]
  const open = (side: number) => router.push(`/area/${ids[two[side]]}`)
  return (
    <View className="bg-white px-5 pt-3 shadow-[0_-8px_24px_#1e2f3314]" style={{ paddingBottom: Math.max(bottom, 14) }}>
      <Text variant="big" className="text-[19px]">
        {same ? 'They cost about the same. Which street feels like yours?' : gains.length ? `Would you pay £${count(gap)} more for ${gains.slice(0, 2).join(' and ')}?` : `${names[two[1 - dear]]} costs ${pounds(gap)} less and gives up little.`}
      </Text>
      <View className="mt-3 flex-row gap-2.5">
        <Button variant="outline" className="flex-1 px-2" onPress={() => open(same ? 0 : 1 - dear)}><Text numberOfLines={1}>{same ? names[two[0]] : 'No, save it'}</Text></Button>
        <Button className="flex-1 px-2" onPress={() => open(same ? 1 : dear)}><Text numberOfLines={1}>{same ? names[two[1]] : 'Yes'}</Text></Button>
      </View>
    </View>
  )
}
