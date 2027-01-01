// Which two areas do you want to compare? You find one by its name or on the map.
import { router, useLocalSearchParams } from 'expo-router'
import Right from 'lucide-react-native/icons/chevron-right'
import MapIcon from 'lucide-react-native/icons/map'
import { useState } from 'react'
import { Pressable, SectionList, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useChoices } from '@/choices'
import { compare, PageTitle, SearchField, useWide, type Pair } from '@/components/parts'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'
import { areaName, data, find } from '@/data'
import { areasNamed, whereIs } from '@/names'
import { search } from '@/search'
import { short, wayFrom } from '@/words'

export default function Choose() {
  const pair = useLocalSearchParams<Pair>(), stays = (pair.id ?? pair.with)!, own = useChoices(), { level } = own, { id } = data[level], wide = useWide(), { top, bottom } = useSafeAreaInsets(), [text, setText] = useState('')
  const best = search(own).list.slice(0, 6).map((area) => ({ id: id[area], more: level === 'wards' ? whereIs(area) : '' }))
  const boroughs = data.boroughs.id.map((id) => ({ id, more: '' })).sort((a, b) => areaName(a.id, level).localeCompare(areaName(b.id, level)))
  const lists: [title: string, areas: typeof best][] = text.trim() ? [['', areasNamed(text)]] : [['Your best matches', best], ['All boroughs', boroughs]]
  const sections = lists.map(([title, areas]) => ({ title, data: areas.filter(({ id }) => id !== stays) })).filter(({ data }) => data.length)
  return (
    <View className="flex-1 bg-white px-5" style={{ paddingTop: top + 10 }}>
      <PageTitle back={`/area/${stays}`}>{`Compare with ${areaName(stays, level)}`}</PageTitle>
      <SearchField label="Area" placeholder="Area, borough, postcode or station" value={text} onChange={setText} />
      {!wide && (
        <Pressable role="button" onPress={() => router.push({ pathname: '/map', params: pair })} className="min-h-[50px] flex-row items-center gap-3 border-b border-line active:bg-mint">
          <Icon as={MapIcon} /><Text variant="head" className="flex-1 text-brand">Choose on the map</Text><Icon as={Right} strokeWidth={2.4} className="size-[18px] text-soft" />
        </Pressable>
      )}
      <SectionList sections={sections} keyExtractor={({ id }) => id} keyboardShouldPersistTaps="handled" stickySectionHeadersEnabled={false} contentContainerStyle={{ paddingBottom: bottom + 20 }}
        ListEmptyComponent={<Text variant="body" className="py-4 text-soft">Nothing has this name in or around London. On the map you can find every area.</Text>}
        renderSectionHeader={({ section: { title } }) => (title ? <Text variant="head" className="pb-1 pt-4">{title}</Text> : null)}
        renderItem={({ item: { id, more } }) => <Row id={id} more={more} onPress={() => compare(pair, id)} />} />
    </View>
  )
}

function Row({ id, more, onPress }: { id: string; more: string; onPress: () => void }) {
  const own = useChoices(), { level, area } = find(id, own.level), choices = { ...own, level }, price = search(choices).market.price[area]
  return (
    <Pressable role="button" onPress={onPress} className="min-h-[50px] flex-row items-center justify-between gap-3 border-b border-line py-1.5 active:bg-mint">
      <View className="shrink"><Text className="leading-[1.2]">{data[level].name[area]}</Text>{!!more && <Text variant="soft">{more}</Text>}</View>
      <Text variant="soft" className="shrink-0 text-right">{wayFrom(choices, area)}{'\n'}{price ? short(price) : 'few sold'}</Text>
    </Pressable>
  )
}
