// Two areas or boroughs next to each other, and what the dearer one gives you for its price
import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useChoices } from '@/choices'
import { TinyHouses } from '@/components/Houses'
import { COLUMN, PageTitle, type Pair } from '@/components/parts'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'
import { data, find } from '@/data'
import { cn } from '@/lib/utils'
import { metric, search, type Choices, type Result } from '@/search'
import { Drawing } from '@/street/Drawing'
import { ofArea } from '@/street/pictures'
import { still } from '@/street/svg'
import { DRAWN } from '@/wishes'
import { count, fact, marks, pounds, withPrice, type Mark } from '@/words'

const FACTS = ['crime', 'tube', 'park', 'quiet', 'primary_results'] // these also help to choose
const NAMES: Record<string, string> = { crime: 'Crimes per 1,000', primary_results: 'Results at age 11', change: 'Price trend', gardens: 'Gardens', clean_air: 'Clean air' } // a name that fits any number
const SAME: Record<string, number> = { pounds: 7500, minutes: 1 } // a smaller difference doesn't matter. For all other numbers it is 2

// One of the two. A ward has the numbers of all wards behind it, and a borough those of all boroughs.
type Side = { id: string; name: string; where: string; choices: Choices; result: Result; area: number }
function side(id: string, own: Choices): Side {
  const { level, area } = find(id, own.level), choices = { ...own, level }, { name, borough } = data[level]
  return { id, name: name[area], where: level === 'wards' ? borough[area] : 'The whole borough', choices, result: search(choices), area }
}

export default function Compare() {
  const { id, with: other } = useLocalSearchParams<{ id: string; with?: string }>(), own = useChoices(), { top, bottom } = useSafeAreaInsets(), width = (Math.min(COLUMN, useWindowDimensions().width) - 52) / 2
  const first = side(id, own), best = first.result.list.find((area) => area !== first.area), change = (pair: Pair) => ({ pathname: '/choose' as const, params: pair })
  // Until you choose the second one, it is the best match of all others. If nothing else fits, you have to choose.
  if (!other) return <Redirect href={best == null ? change({ id }) : { pathname: '/compare/[id]', params: { id, with: data[first.choices.level].id[best] } }} />

  const sides = [first, side(other, own)], asked = first.result.wishes.length, wishes = withPrice(first.result.wishes), facts = FACTS.filter((id) => !wishes.some((wish) => wish.id === id)).slice(0, Math.max(0, 9 - wishes.length)).map(fact)
  const [all, more] = [wishes, facts].map((list) => sides.map(({ choices, result, area }) => marks(choices, result, area, list))), lines = all.map((marks, at) => [...marks, ...more[at]])
  const mine = all.map((marks) => marks.slice(marks.length - asked)) // without the price, if you gave no limit
  return (
    <View className="flex-1 bg-white">
      <View className="px-5 pb-2" style={{ paddingTop: top + 10 }}><PageTitle back={`/area/${id}`}>{sides.every(({ choices }) => choices.level === 'boroughs') ? 'Which borough?' : 'Which street?'}</PageTitle></View>
      <ScrollView className="flex-1" contentContainerClassName="px-5 pb-4" showsVerticalScrollIndicator={false}>
        <View className="mb-2.5 flex-row gap-3">
          {sides.map(({ id: one, name, where, choices, result, area }, at) => (
            <View key={at} style={{ width }}>
              <Pressable role="link" aria-label={`Open ${name}`} onPress={() => router.push(`/area/${one}`)}>
                <View className="overflow-hidden rounded-[18px] bg-gradient-to-b from-[#8FD0E6] to-[#DDF1F2]"><Drawing xml={still(ofArea(choices, result, area, { note: '' }), { width, height: 110, ground: 88, tall: 66, least: 0.34, most: 0.8 })} width={width} height={110} /></View>
                <Text numberOfLines={1} className="mt-1.5 font-heading text-[18px] leading-[1.2]">{name}</Text>
                <Text variant="soft" numberOfLines={1}>{where}</Text>
                {asked > 0 && <Text className="mb-1 font-strong text-[14px] leading-[1.25]">{mine[at].filter(({ good }) => good).length} of {asked} wish{asked === 1 ? '' : 'es'}</Text>}
                <TinyHouses marks={mine[at]} width={width} most={22} />
              </Pressable>
              <Pressable role="button" aria-label={`Change ${name}`} onPress={() => router.push(change(at ? { id } : { with: other }))} className="absolute right-0 top-0 h-11 justify-center px-1.5">
                <View className="rounded-full bg-white px-3 py-1"><Text className="font-strong text-[14px] leading-[1.25] text-brand">Change</Text></View>
              </Pressable>
            </View>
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
      <Question sides={sides} lines={lines} bottom={bottom} />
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

function Question({ sides, lines, bottom }: { sides: Side[]; lines: Mark[][]; bottom: number }) {
  const [a, b] = lines.map(([price]) => price.number ?? 0), dear = a >= b ? 0 : 1, gap = Math.abs(a - b), known = a && b, same = gap <= SAME.pounds || !known, [more, less] = [lines[dear], lines[1 - dear]]
  // First the shorter way, then the wishes that only the dearer one has, and then where it is clearly better
  const pairs = more.map((one, at) => ({ one, other: less[at], ahead: better(one, less[at]) < 0 })), gain = (list: typeof pairs) => list.flatMap(({ one }) => DRAWN[one.id]?.gain ?? [])
  const gains = [...new Set([
    ...pairs.filter(({ one, ahead }) => ahead && one.id.startsWith('to_')).map(({ one, other }) => `${other.number! - one.number!} minutes less travel`),
    ...gain(pairs.filter(({ one, other }) => one.good && !other.good)),
    ...gain(pairs.filter(({ one, other, ahead }) => ahead && FACTS.includes(one.id) && Math.abs(one.number! - other.number!) >= 6)),
  ])]
  const open = (side: number) => router.push(`/area/${sides[side].id}`)
  return (
    <View className="bg-white px-5 pt-3 shadow-[0_-8px_24px_#1e2f3314]" style={{ paddingBottom: Math.max(bottom, 14) }}>
      <Text variant="big" className="text-[19px]">
        {same ? `${known ? 'They cost about the same. ' : ''}Which one feels like yours?` : gains.length ? `Would you pay £${count(gap)} more for ${gains.slice(0, 2).join(' and ')}?` : `${sides[1 - dear].name} costs ${pounds(gap)} less and gives up little.`}
      </Text>
      <View className="mt-3 flex-row gap-2.5">
        <Button variant="outline" className="flex-1 px-2" onPress={() => open(same ? 0 : 1 - dear)}><Text numberOfLines={1}>{same ? sides[0].name : 'No, save it'}</Text></Button>
        <Button className="flex-1 px-2" onPress={() => open(same ? 1 : dear)}><Text numberOfLines={1}>{same ? sides[1].name : 'Yes'}</Text></Button>
      </View>
    </View>
  )
}
