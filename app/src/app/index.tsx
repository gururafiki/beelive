import { router } from 'expo-router'
import Plus from 'lucide-react-native/icons/plus'
import { Platform, Pressable, View } from 'react-native'
import { NAME } from '@/brand'
import { setPlace, useChoices } from '@/choices'
import { Bedrooms, Details, Kinds, Price, Times } from '@/components/HomeForm'
import { Foot, Screen, useWide } from '@/components/parts'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'
import { Changes, SecondPlace, Train, wayText } from '@/components/WayForm'
import { WishLine } from '@/components/WishLine'
import { station } from '@/data'
import { search } from '@/search'
import { count, whichOnes } from '@/words'

export default function Start() {
  return useWide() ? <Everything /> : <Home />
}

function Home() {
  const choices = useChoices(), result = search(choices)
  const next = () => { if (!choices.places[0].minutes) setPlace(0, { minutes: 45 }); router.push('/way') }
  return (
    <Screen foot={<Foot big={count(result.all)} small={whichOnes(result, choices.level)} label="Next" to={next} />}>
      <Text variant="title">Your home</Text>
      <Kinds />
      <Times />
      <Bedrooms />
      <Price />
      <View><Details /><Sources /></View>
    </Screen>
  )
}

// On a computer all questions are on one page, next to the map
function Everything() {
  const choices = useChoices(), { wishes } = search(choices), [first] = choices.places
  return (
    <Screen>
      <Kinds height={50} />
      <Times height={58} />
      <Bedrooms />
      <Price />
      <View className="gap-1 border-t border-line pt-2">
        <View className="h-[30px] flex-row items-center justify-between">
          <View className="shrink flex-row items-center"><Text variant="head">Way home from </Text><Pressable role="button" onPress={() => router.push('/station/1')} className="min-h-11 shrink justify-center"><Text numberOfLines={1} className="font-strong text-brand underline">{station(first.station)!.name}</Text></Pressable></View>
          <Text testID="way" variant="big">{wayText(first.minutes)}</Text>
        </View>
        <Train />
        <Changes place={0} />
        <SecondPlace />
      </View>
      <View className="border-t border-line pt-3">
        <View className="mb-1.5 flex-row items-center justify-between">
          <Text variant="head">Your wishes</Text>
          <Button size="pill" onPress={() => router.push('/add')}><Icon as={Plus} strokeWidth={2.8} className="text-white" /><Text>Add a wish</Text></Button>
        </View>
        {wishes.length > 0 && <Text variant="soft" className="text-right text-[13.5px]">Must have</Text>}
        {wishes.map((wish) => <WishLine key={wish.id} wish={wish} pale="bg-mint" />)}
      </View>
      <View><Details /><Sources /></View>
    </Screen>
  )
}

const Sources = () => <Pressable role="link" onPress={() => router.push('/about')} className="min-h-11 justify-center border-t border-line"><Text variant="soft" className="underline">{Platform.OS === 'web' ? `Sources, and ${NAME} on your phone` : 'Where the numbers come from'}</Text></Pressable>
