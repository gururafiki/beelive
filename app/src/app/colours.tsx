// What should the map show: how well areas fit, or one of our numbers?
import Check from 'lucide-react-native/icons/check'
import { Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useChoices } from '@/choices'
import { useShown } from '@/colours'
import { Groups } from '@/components/Groups'
import { goBack, PageTitle, useWide } from '@/components/parts'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'
import { cn } from '@/lib/utils'
import { numberName } from '@/words'

export default function Colours() {
  const { id: shown } = useShown(), { places } = useChoices(), { top, bottom } = useSafeAreaInsets(), wide = useWide()
  const row = (id?: string) => (
    <Pressable key={id ?? ''} role="radio" aria-checked={id === shown} onPress={() => { useShown.setState({ id }); if (!wide) goBack('/map') }} className="min-h-11 flex-row items-center justify-between gap-3 border-t border-line py-1.5">
      <Text className={cn('flex-1 leading-[1.2]', id === shown && 'font-strong text-brand')}>{id ? numberName(id) : 'How well areas fit your wishes'}</Text>
      {id === shown && <Icon as={Check} strokeWidth={3} className="size-5" />}
    </Pressable>
  )
  return (
    <View className="flex-1 bg-white px-5" style={{ paddingTop: top + 10 }}>
      <PageTitle back="/map">What should the map show?</PageTitle>
      <ScrollView className="mt-3 flex-1" contentContainerStyle={{ paddingBottom: bottom + 24 }} showsVerticalScrollIndicator={false}>
        {row()}
        <Text variant="head" className="mb-2 mt-4">For homes like yours</Text>
        {['price', 'change', 'sold', ...places.map(({ station }) => `to_${station}`)].map(row)}
        <Text variant="head" className="mb-2 mt-4">Everything else</Text>
        <Groups of={() => true} value={(ids) => (ids.includes(shown!) ? 'on the map' : '')}>{row}</Groups>
      </ScrollView>
    </View>
  )
}
