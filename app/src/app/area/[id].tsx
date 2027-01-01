import { router, useLocalSearchParams } from 'expo-router'
import { useWindowDimensions, View } from 'react-native'
import { useChoices } from '@/choices'
import { TenHouses, WishHouse } from '@/components/Houses'
import { Numbers } from '@/components/Numbers'
import { Foot, Screen } from '@/components/parts'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'
import { data, find } from '@/data'
import { cn } from '@/lib/utils'
import { search } from '@/search'
import { count, marks, mostly, pounds, short, stationOf, wayFrom, withPrice } from '@/words'
import { iconOf } from '@/wishes'

export default function Area() {
  const { id, look } = useLocalSearchParams<{ id: string; look?: string }>(), own = useChoices(), { level, area } = find(id, own.level), choices = { ...own, level }, result = search(choices)
  const { name, borough, residents } = data[level], price = result.market.price[area], all = marks(choices, result, area, withPrice(result.wishes))
  const asked = all.slice(all.length - result.wishes.length), met = asked.filter(({ good }) => good).length // without the price, if you gave no limit
  const now = all.find(({ id }) => id === look || (look === 'way' && id.startsWith('to_'))) ?? all.find(({ good }) => !good) ?? all[0]
  const row = useWindowDimensions().width < 360 ? 6 : 7
  return (
    <Screen foot={<Foot big={!price ? 'Few sales' : price < 1e6 ? pounds(price) : short(price)} small={`typical${choices.bedrooms ? `, ${choices.bedrooms}+ bedrooms` : ' price'}`} label="Prices and homes" to={`/prices/${id}`} />}>
      <View>
        <Text variant="title" className="text-[28px]">{name[area]}</Text>
        <Text className="mt-0.5 text-[15.5px] text-soft">{level === 'wards' ? borough[area] : 'The whole borough'}, {wayFrom(choices, area)} from {stationOf(choices.places[0].station)}</Text>
      </View>
      <View>
        <View className="mb-2 flex-row items-baseline justify-between"><Text variant="head">{asked.length ? `${met} of your ${asked.length} wish${asked.length === 1 ? '' : 'es'}` : 'No wishes yet'}</Text><Text variant="soft">Tap a house</Text></View>
        <View className="flex-row flex-wrap gap-y-2.5">
          {all.map((mark) => <View key={mark.id} style={{ width: `${100 / Math.min(row, Math.max(5, all.length))}%` }}><WishHouse mark={mark} on={mark === now} onPress={() => router.setParams({ look: mark.id })} /></View>)}
        </View>
      </View>
      <View aria-live="polite" className={cn('rounded-[18px] px-4 py-3 transition-colors', now.good ? 'bg-mint' : 'bg-warn-pale')}>
        <Text className={cn('font-strong text-[17px] leading-[1.25] text-brand', !now.good && 'text-warn')}>{now.title}</Text>
        <Text variant="body" className="mt-0.5">{now.text}</Text>
        {now.share != null && <View className="mt-2"><TenHouses lit={Math.round(now.share / 10)} wrong={!now.good} /></View>}
      </View>
      <View className="flex-row items-center gap-3 border-t border-line pt-2.5">
        <View className="size-[34px] items-center justify-center rounded-[11px] bg-mint"><Icon as={iconOf('sold')} className="size-[21px]" /></View>
        <View><Text className="text-[15.5px] leading-[1.2]">{mostly(result.market.look[area])}</Text><Text variant="soft">{count(residents[area])} residents</Text></View>
      </View>
      <Numbers level={level} area={area} />
    </Screen>
  )
}
