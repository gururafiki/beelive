// Where do you come home from? The first or the second place, out of all stations
import { useLocalSearchParams } from 'expo-router'
import Left from 'lucide-react-native/icons/chevron-left'
import Search from 'lucide-react-native/icons/search'
import { useState } from 'react'
import { FlatList, Pressable, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { setPlace } from '@/choices'
import { goBack } from '@/components/Header'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'
import { data } from '@/data'

const USUAL = ['Kings Cross', 'Liverpool Street', 'Bank', 'Canary Wharf', 'London Bridge', 'Waterloo', 'Victoria', 'Paddington', 'Oxford Circus', 'Stratford']
const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9 ]/g, '')

export default function Stations() {
  const { place } = useLocalSearchParams<{ place: string }>(), { top } = useSafeAreaInsets(), [text, setText] = useState('')
  const wanted = plain(text).trim(), starts = (name: string) => plain(name).split(' ').some((_, at, words) => words.slice(at).join(' ').startsWith(wanted))
  const found = wanted ? data.stations.filter(({ name }) => starts(name)) : USUAL.flatMap((name) => data.stations.filter((one) => one.name === name))
  return (
    <View className="flex-1 bg-white px-5" style={{ paddingTop: top + 10 }}>
      <View className="flex-row items-center gap-3">
        <Button variant="mint" size="round" aria-label="Back" onPress={() => goBack('/way')}><Icon as={Left} strokeWidth={2.4} className="size-6" /></Button>
        <Text variant="title" className="shrink text-[25px]">{place === '2' ? 'Who else, from where?' : 'Where do you come from?'}</Text>
      </View>
      <View className="mb-2 mt-4 h-[52px] flex-row items-center gap-2.5 rounded-2xl bg-mint px-4">
        <Icon as={Search} />
        <TextInput autoFocus value={text} onChangeText={setText} placeholder="Station near work or school" aria-label="Station" autoCorrect={false} className="h-full flex-1 font-body text-[17px] text-ink outline-none" placeholderTextColor="#54666a" />
      </View>
      <FlatList data={found} keyExtractor={({ id }) => id} keyboardShouldPersistTaps="handled" ListEmptyComponent={<Text variant="body" className="py-4 text-soft">No station with this name in or around London.</Text>}
        renderItem={({ item: { id, name } }) => (
          <Pressable role="button" onPress={() => { setPlace(place === '2' ? 1 : 0, { station: id }); goBack('/way') }} className="min-h-[50px] justify-center border-b border-line active:bg-mint"><Text>{name}</Text></Pressable>
        )} />
    </View>
  )
}
