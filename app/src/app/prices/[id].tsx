// What homes like yours cost in an area: over the years, for your money, and on sale now
import { Link, router, useLocalSearchParams } from 'expo-router'
import Left from 'lucide-react-native/icons/chevron-left'
import { useEffect, useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useChoices } from '@/choices'
import { Bars, NEW_TAB } from '@/components/parts'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'
import { data, find, loadShape } from '@/data'
import { cn } from '@/lib/utils'
import { portals, type Shape } from '@/portals'
import { market, soldIn, type Choices } from '@/search'
import { Drawing } from '@/street/Drawing'
import { drawings, homeIn } from '@/street/svg'
import { pounds, short, soldHere, years } from '@/words'
import { iconOf } from '@/wishes'

// The list of homes is only for your own computer, so the public website doesn't even have the code for it.
const ForSale = __DEV__ && (require('@/components/ForSale') as typeof import('@/components/ForSale')).ForSale

const AGO = [10, 5, 3, 2, 1, 0], SIZES = ['under 70', '70–89', '90–109', '110–129', '130–149', '150+'], CLOSE = 75_000

export default function Prices() {
  const { id } = useLocalSearchParams<{ id: string }>(), own = useChoices(), { level, area } = find(id, own.level), choices = { ...own, level }, { price, look, sold } = market(choices)
  const now = price[area], { top, bottom } = useSafeAreaInsets(), [room, setRoom] = useState(0), { name, district } = data[level]

  // What your money buys: the sizes of homes that cost about as much as you want to pay
  const around = (money: number) => {
    const { homes } = data, sizes = [0, 0, 0, 0, 0, 0]
    for (const row of soldIn(level, area, choices))
      if (Math.abs((homes.price[row] + 0.5) * homes.price_step - money) <= CLOSE) sizes[Math.max(0, Math.min(5, Math.floor((homes.size[row] * homes.size_step - 50) / 20)))] += homes.n[row]
    return { money, sizes, enough: sizes.reduce((sum, n) => sum + n, 0) >= 10 }
  }
  const yours = choices.price ? around(choices.price) : undefined, { money, sizes, enough } = yours?.enough || !now ? (yours ?? around(0)) : around(now), usual = sizes.indexOf(Math.max(...sizes))
  return (
    <View className="flex-1 bg-white">
      {now ? <Growing home={look[area]} now={now} changes={AGO.map((n) => (n ? market({ ...choices, years: n }).change[area]! : 0))} place={name[area]} /> : (
        <View className="gap-1 px-5" style={{ paddingTop: top + 70 }}><Text variant="title">Few sales</Text><Text variant="body">Fewer than 4 homes like yours are sold in {name[area]} in a year, so we can’t say what they cost.</Text></View>
      )}
      <Button variant={now ? 'white' : 'mint'} size="round" aria-label="Back" onPress={() => router.dismissTo(`/area/${id}`)} className="absolute left-5" style={{ top: top + 10 }}><Icon as={Left} strokeWidth={2.4} className="size-6" /></Button>
      <ScrollView onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.height)} className="flex-1" contentContainerClassName="gap-3.5 px-5 pb-4 pt-3" showsVerticalScrollIndicator={false}>
        {(enough || choices.price > 0) && <View className="rounded-[20px] bg-mint px-4 py-3">
          <Text variant="head">What your money buys</Text>
          <Text variant="body" className="mt-0.5">{enough ? `${yours && !yours.enough ? `Hardly any homes here cost ${pounds(choices.price)}. ` : ''}Around ${pounds(money)}, homes here usually have ${SIZES[usual].replace('–', ' to ').replace('150+', '150 or more')} m².` : 'Too few homes were sold here at your price.'}</Text>
          {enough && <View className="mt-2.5">
            <Bars values={sizes} height={54} gap={7} fill={(at) => (at === usual ? 'bg-bar' : 'bg-[#a9cfc4]')} />
            <View className="mt-1 flex-row gap-[7px]">{SIZES.map((size, at) => <Text key={size} numberOfLines={1} className={cn('flex-1 text-center text-[11.5px] leading-[1.2]', at === usual && 'font-strong')}>{size}</Text>)}</View>
            <Text variant="soft" className="mt-px text-center text-[12.5px]">m² of homes that were sold here</Text>
          </View>}
        </View>}
        <View className="flex-row items-center gap-2.5"><Icon as={iconOf('sold')} className="size-[21px]" /><Text className="shrink text-[15.5px]">{soldHere(sold[area])}</Text></View>
        {ForSale && level === 'wards' && <View className="border-t border-line pt-3"><ForSale area={area} choices={choices} room={room - 28} /></View>}
      </ScrollView>
      <View className="bg-white px-5 pt-3 shadow-[0_-8px_24px_#1e2f3314]" style={{ paddingBottom: Math.max(bottom, 14) }}>
        <Text variant="head">See homes for sale now</Text>
        <View className="mt-2 h-[50px] flex-row gap-2">
          <Portals key={id} id={id} choices={choices} area={area} />
        </View>
        <Text variant="soft" className="mt-1.5 text-[13.5px]">They open with your search filled in{district?.[area] ? `. Zoopla and OnTheMarket show all of ${district[area]}` : ''}.</Text>
      </View>
    </View>
  )
}

// For their search they need the outline of the area. The "key" above makes sure that it is never the one of the last area.
function Portals({ id, choices, area }: { id: string; choices: Choices; area: number }) {
  const { level } = choices, [shape, setShape] = useState<Shape>()
  useEffect(() => { loadShape(level, id).then(setShape) }, [])
  return shape && portals(level, area, shape, choices).map(({ name, url }) => (
    <Link key={name} href={url as `https://${string}`} {...NEW_TAB} asChild><Button role="link" className="h-[50px] shrink rounded-2xl px-2" style={{ flexGrow: name.length }}><Text className="text-[15px]">{name}</Text></Button></Link>
  ))
}

// A house that grows with its price. Tap a year to compare it with today.
function Growing({ home, now, changes, place }: { home: string; now: number; changes: number[]; place: string }) {
  const { top } = useSafeAreaInsets(), [at, pick] = useState(1), year = +data.catalogue.sources.prices.date.slice(-4), more = changes[at], prices = changes.map((change) => Math.round(now / (1 + change / 100) / 5000) * 5000)
  const [w, h] = drawings[home].size!, wide = home.startsWith('terraced') ? w / 3 : w, scale = Math.min(54 / wide, 104 / h) / Math.max(...prices)
  return (
    <View>
      <View className="h-[218px] bg-gradient-to-b from-[#8FD0E6] to-[#DDF1F2]" style={{ height: top + 218 }}>
        <View className="absolute inset-x-0 bottom-0 h-[62px] rounded-t-[60%] bg-[#C6DBB6]" />
        <View className="absolute inset-x-0 bottom-0 h-[46px] bg-white"><View className="h-[5px] bg-[#E9DFCF]" /></View>
        <View className="absolute inset-x-1 bottom-0 flex-row items-end">
          {prices.map((price, n) => (
            <Pressable key={AGO[n]} role="button" aria-pressed={n === at} aria-label={`${AGO[n] ? year - AGO[n] : 'Now'}: ${pounds(price)}`} onPress={() => pick(n)} className="flex-1 items-center">
              <View className={cn('mb-1.5 rounded-[9px] px-1.5 py-[3px] transition-colors', n === at && 'bg-brand')}><Text numberOfLines={1} className={cn('font-strong text-[14px] leading-[1.15]', n === at && 'text-white')}>{short(price)}</Text></View>
              <View className={cn('transition-opacity', n !== at && n < 5 && 'opacity-55')}><Drawing xml={homeIn(home, wide * scale * price, h * scale * price, true)} width={wide * scale * price} height={h * scale * price} /></View>
              <View className="h-[42px] justify-center"><Text className={cn('text-[14.5px] leading-[1.2]', n === at && 'font-strong')}>{AGO[n] ? year - AGO[n] : 'now'}</Text></View>
            </Pressable>
          ))}
        </View>
      </View>
      <View className="px-5">
        <Text variant="title" className="text-[28px]">{pounds(now)}</Text>
        <Text aria-live="polite" className="mt-0.5 text-[16px] text-soft">{place}: {!AGO[at] ? 'for homes like yours, as sold lately.' : `${more ? `${Math.abs(more)}% ${more > 0 ? 'more' : 'less'} than` : 'about the same as'} ${years(AGO[at])} ago.`}</Text>
      </View>
    </View>
  )
}
