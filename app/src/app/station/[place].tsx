// Where do you come home from? The first or the second place, out of all stations
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { FlatList, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { setPlace, useChoices } from '@/choices'
import { goBack, PageTitle, SearchField } from '@/components/parts'
import { Text } from '@/components/ui/text'
import { data } from '@/data'
import { fitting } from '@/names'

const USUAL = ['Kings Cross', 'Liverpool Street', 'Bank', 'Canary Wharf', 'London Bridge', 'Waterloo', 'Victoria', 'Paddington', 'Oxford Circus', 'Stratford']

export default function Stations() {
  const { place } = useLocalSearchParams<{ place: string }>(), { top } = useSafeAreaInsets(), [text, setText] = useState('')
  const fits = fitting(text), taken = useChoices().places[place === '2' ? 0 : 1]?.station
  const found = (text.trim() ? data.stations.filter(({ name }) => fits(name)) : USUAL.flatMap((name) => data.stations.filter((one) => one.name === name))).filter(({ id }) => id !== taken)
  return (
    <View className="flex-1 bg-white px-5" style={{ paddingTop: top + 10 }}>
      <PageTitle back="/way">{place === '2' ? 'Who else, from where?' : 'Where do you come from?'}</PageTitle>
      <SearchField autoFocus label="Station" placeholder="Station near work or school" value={text} onChange={setText} />
      <FlatList data={found} keyExtractor={({ id }) => id} keyboardShouldPersistTaps="handled" ListEmptyComponent={<Text variant="body" className="py-4 text-soft">No station with this name in or around London.</Text>}
        renderItem={({ item: { id, name } }) => (
          <Pressable role="button" onPress={() => { setPlace(place === '2' ? 1 : 0, { station: id }); goBack('/way') }} className="min-h-[50px] justify-center border-b border-line active:bg-mint"><Text>{name}</Text></Pressable>
        )} />
    </View>
  )
}
