// The map with the best areas as cards
import { router } from 'expo-router'
import Left from 'lucide-react-native/icons/chevron-left'
import House from 'lucide-react-native/icons/house'
import Palette from 'lucide-react-native/icons/palette'
import Sliders from 'lucide-react-native/icons/sliders-horizontal'
import Train from 'lucide-react-native/icons/train-front'
import X from 'lucide-react-native/icons/x'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { FlatList, Pressable, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { choose } from '@/choices'
import { greens, shades, useShown } from '@/colours'
import { areaName, data, type Level } from '@/data'
import { cn } from '@/lib/utils'
import { below, column, metric, placeOf, search, step, value, type Choices } from '@/search'
import { Drawing } from '@/street/Drawing'
import { ofArea } from '@/street/pictures'
import { still } from '@/street/svg'
import { amount, areas, count, counts, haveAll, homeWords, lower, marks, missing, mostly, numberName, pounds, unit, wayFrom, WAYS } from '@/words'
import { AreaMap } from './AreaMap'
import { TinyHouses } from './Houses'
import { Chips, compare, goBack, type Pair } from './parts'
import { Button } from './ui/button'
import { Icon } from './ui/icon'
import { Text } from './ui/text'

const CARD = 252, LEVELS: { key: Level; name: string }[] = [{ key: 'wards', name: 'Areas' }, { key: 'boroughs', name: 'Boroughs' }]

// "open" are the areas whose pages are open next to the map. With a "pair", you are choosing an area to compare.
export function Places({ choices, wide, open, pair }: { choices: Choices; wide: boolean; open: string[]; pair?: Pair }) {
  const { level, places } = choices, { id, centre } = data[level], result = search(choices), { wishes, list, all, one, market } = result, { id: shown } = useShown()
  const { top, bottom } = useSafeAreaInsets(), { height } = useWindowDimensions(), low = height < 720, above = (low ? 266 : 312) + Math.max(0, bottom - 12), row = useRef<FlatList<number>>(null), [tapped, tap] = useState<string>(), [seen, see] = useState<string>(), [tall, setTall] = useState(66), stays = pair && (pair.id ?? pair.with)
  const { cards, colours, fit } = useMemo(() => {
    const first = id.indexOf(tapped!), good = list.slice(0, all)
    return {
      cards: (first < 0 ? list : [first, ...list.filter((area) => area !== first)]).filter((area) => id[area] !== stays),
      colours: (shown ? shades(shown, choices) : greens(choices)).areas,
      fit: (good.length > 2 ? good : list.slice(0, 15)).map((area) => centre[area]),
    }
  }, [result, tapped, shown, stays])
  const opened = open.filter((one) => id.includes(one)), picked = (opened.length ? opened : [cards.includes(id.indexOf(seen!)) ? seen! : id[cards[0]]]).map((one) => id.indexOf(one)).filter((area) => area >= 0)
  // If a page is open next to the map, it shows another area from now on, at the same topic. A card is only drawn again if it changes, so it looks in "press" for what a tap does now.
  const show = (area: number) => { see(id[area]); if (pair) compare(pair, id[area]); else if (open.length) router.setParams({ id: id[area] }); else router.push(`/area/${id[area]}`) }, press = useRef(show)
  useEffect(() => { press.current = show })
  // An area that you tap on the map gets the first card.
  const pick = (area: number) => { tap(id[area]); see(id[area]); row.current?.scrollToOffset({ offset: 0 }); if (open.length) show(area) }
  return (
    <View className="flex-1">
      <AreaMap level={level} colours={colours} fit={fit} from={places[0].station} picked={picked} onPick={pick} pins={[...new Set([...picked, ...cards.slice(0, 15)])].map((area) => ({ area, home: market.look[area] }))}
        space={wide ? { top: tall + 91, bottom: above + 28, left: 60, right: 60 } : { top: top + tall + 79, bottom: above + 72, left: 45, right: 45 }} buttons={wide ? { right: 24, top: 86 } : { right: 16, bottom: above + 8 }} />
      <View onLayout={({ nativeEvent }) => setTall(nativeEvent.layout.height)} className={cn('absolute gap-1.5 rounded-[22px] bg-white shadow-[0_6px_20px_#1e2f331f]', wide ? 'left-6 top-[22px] w-[340px] px-[22px] py-3' : 'inset-x-4 p-2')} style={wide ? undefined : { top: top + 10 }}>
        <View className="flex-row items-center gap-2.5">
          {!wide && <Button variant="mint" size="round" aria-label="Back" onPress={() => goBack('/list')}><Icon as={Left} strokeWidth={2.4} className="size-6" /></Button>}
          <View className="flex-1">
            <Text testID="headline" role="heading" aria-live="polite" numberOfLines={shown || pair ? 2 : 1} className={cn('font-heading leading-[1.2]', shown ? 'text-[18px]' : wide ? 'text-[25px]' : 'text-[20px]')}>
              {shown ? numberName(shown) : stays ? `Compare with ${areaName(stays, level)}` : !wishes.length ? `${areas(all, level)} to choose from` : all ? `${count(all)} ${haveAll(all, level)}` : `No ${unit(1, level)} has it all`}
            </Text>
            {shown ? <Text variant="soft">{whatItCounts(shown, choices)}</Text> : pair ? <Text variant="soft">{wide ? 'Tap another area on the map' : 'Tap an area, and then its card'}</Text>
              : <Text variant="soft">{!wishes.length ? 'What matters to you?' : one ? `${count(one)}${all ? ' more' : ''} ${one === 1 ? 'misses' : 'miss'} one wish` : list.length ? 'Best match first' : 'Loosen a must-have to see some'}</Text>}
          </View>
          {shown ? <Button variant="mint" size="round" aria-label="Show how well areas fit" onPress={() => useShown.setState({ id: undefined })}><Icon as={X} strokeWidth={2.6} /></Button>
            : !wide && !pair && <Button variant="mint" size="round" aria-label="Change your wishes" onPress={() => router.push('/list')}><Icon as={Sliders} className="size-[22px]" /></Button>}
        </View>
        {shown ? <Legend id={shown} choices={choices} /> : <Missing choices={choices} short={!wide && low} />}
      </View>
      <Button variant="white" size="pill" onPress={() => router.push('/colours')} className="absolute shadow-[0_4px_14px_#1e2f331f]" style={wide ? { right: 24, top: 138 } : { right: 16, bottom: above + 60 }}><Icon as={Palette} /><Text>Colours</Text></Button>
      <View className={cn('absolute w-[194px] rounded-[18px] bg-white p-1 shadow-[0_4px_14px_#1e2f331f]', wide ? 'right-6 top-[22px]' : 'left-4')} style={wide ? undefined : { bottom: above + 4 }}><Chips pale="bg-white" options={LEVELS} value={level} onChange={(level) => choose({ level })} /></View>
      <Pressable role="link" onPress={() => router.push('/about')} className={cn('absolute rounded-md bg-white/70 px-1.5', wide ? 'bottom-1.5 right-6' : 'left-4')} style={wide ? undefined : { bottom: above - 14 }}><Text className="text-[10.5px] text-soft">© OpenMapTiles © OpenStreetMap</Text></Pressable>
      <FlatList ref={row} horizontal data={cards} keyExtractor={(area) => id[area]} extraData={`${picked} ${stays}`} className="absolute inset-x-0" style={{ bottom: wide ? 20 : Math.max(12, bottom) }} contentContainerClassName={cn('gap-3 pb-2.5 pt-1', wide ? 'px-6' : 'px-4')}
        initialNumToRender={6} windowSize={3} getItemLayout={(_, index) => ({ length: CARD, offset: CARD * index, index })} showsHorizontalScrollIndicator={wide} snapToInterval={wide ? undefined : CARD} decelerationRate="fast"
        scrollEventThrottle={100} onScroll={wide ? undefined : ({ nativeEvent: { contentOffset: { x } } }) => see(id[cards[Math.round(x / CARD)]])}
        renderItem={({ item: area }) => <Card area={area} low={low} choices={choices} on={picked.includes(area)} pair={pair} onPress={() => press.current(area)} />} />
    </View>
  )
}

function whatItCounts(id: string, choices: Choices) {
  const { changes } = placeOf(id, choices) ?? {}, meaning = counts(id, step(id, choices)) + (changes ? `, ${WAYS[changes][0]}` : ''), yours = ['price', 'change', 'sold'].includes(id) && homeWords(choices).name
  return yours ? yours + (meaning && `, ${lower(meaning)}`) : meaning || `Average ${amount(id, below(column(id, choices), 0.5))[0]}`
}

// What the greens mean. Without choices, or if everything is a must-have, there is only one. Numbers on the two dark ones are white.
function Missing({ choices, short }: { choices: Choices; short: boolean }) {
  const { colours, areas: painted } = greens(choices), { wishes } = search(choices)
  return colours.length > 1 && (
    <View testID="greens" className="gap-0.5 px-1.5 pb-1 lg:px-0">
      <View className="flex-row items-center gap-2.5">
        <Text variant="soft" className="text-[13px]">Wishes missing</Text>
        <View className="h-5 flex-1 flex-row overflow-hidden rounded-full">{colours.map((colour, missed) => <View key={colour} className="flex-1 items-center justify-center" style={{ backgroundColor: colour }}><Text className={cn('font-strong text-[13px] leading-none', colour < '#3' && 'text-white')}>{missed === 5 ? '5+' : missed}</Text></View>)}</View>
      </View>
      {!short && painted.includes(null) && <Text variant="soft" className="text-[13px]">No colour: {wishes.some(({ must }) => must) ? 'a must-have is missing' : lower(amount('price', null)[1])}</Text>}
    </View>
  )
}

// What the colours mean: five steps, and the number between each two of them
function Legend({ id, choices }: { id: string; choices: Choices }) {
  const { limits, colours, unknown } = shades(id, choices), { unit } = metric(id), { changes } = placeOf(id, choices) ?? {}
  return (
    <View testID="legend" className="px-1.5 pb-1 lg:px-0">
      <View className="h-3 flex-row overflow-hidden rounded-full">{colours.map((colour) => <View key={colour} className="flex-1" style={{ backgroundColor: colour }} />)}</View>
      <View className="h-[18px]">{limits.map((limit, at) => <Text key={limit} className="absolute w-16 text-center text-[13px] leading-[1.4]" style={{ left: `${((at + 1) / colours.length) * 100}%`, marginLeft: -32 }}>{unit === 'energy' || unit === 'minutes' ? limit : amount(id, limit)[0]}</Text>)}</View>
      {unknown && <Text variant="soft" className="text-[13px]">Grey: {changes ? WAYS[changes][1] : lower(amount(id, null)[1])}</Text>}
    </View>
  )
}

const Card = memo(({ area, low, choices, on, pair, onPress }: { area: number; low: boolean; choices: Choices; on: boolean; pair?: Pair; onPress: () => void }) => {
  const { level } = choices, { name, borough } = data[level], result = search(choices), { market } = result, all = marks(choices, result, area), price = market.price[area], { id: shown } = useShown()
  return (
    <Pressable role={pair ? 'button' : 'link'} aria-label={`${pair ? 'Compare with' : 'Open'} ${name[area]}`} onPress={onPress} className={cn('w-60 overflow-hidden rounded-[22px] bg-white', on ? 'shadow-[0_0_0_3px_#0f4c43,0_10px_26px_#1e2f3326]' : 'shadow-[0_6px_20px_#1e2f331f]')}>
      <View className="justify-end overflow-hidden bg-gradient-to-b from-[#8FD0E6] to-[#DDF1F2]" style={{ height: low ? 80 : 126 }}><Drawing xml={still(ofArea(choices, result, area, { note: '' }), { width: 240, height: 126, ground: 101, tall: 69, least: 0.4, most: 1.1 })} width={240} height={126} /></View>
      <View className="px-3.5 pb-3 pt-2">
        <Text numberOfLines={1} className="font-heading text-[19px] leading-[1.2]">{name[area]}</Text>
        {level === 'wards' && <Text variant="soft" numberOfLines={1}>{borough[area]}</Text>}
        <View className="mb-1.5 mt-1 flex-row gap-3">
          <Fact icon={Train}>{wayFrom(choices, area)}</Fact>
          <Fact icon={House}>{price ? pounds(price) : 'few sold'}</Fact>
        </View>
        <TinyHouses marks={all} width={212} />
        <Text numberOfLines={1} className={cn('mt-1 font-strong text-[14px] leading-[1.25] text-brand', !shown && all.some(({ good }) => !good) && 'text-warn')}>
          {shown ? `${amount(shown, value({ id: shown, column: column(shown, choices), must: false }, level, market, area))[0]}, ${lower(numberName(shown))}` : all.length ? missing(all) : mostly(market.look[area])}
        </Text>
      </View>
    </Pressable>
  )
}, (a, b) => a.area === b.area && a.choices === b.choices && a.on === b.on && a.low === b.low && a.pair === b.pair)

const Fact = ({ icon, children }: { icon: typeof Train; children: string }) => <View className="flex-row items-center gap-1"><Icon as={icon} className="size-[17px]" /><Text className="font-strong text-[15px] leading-[1.2]">{children}</Text></View>
