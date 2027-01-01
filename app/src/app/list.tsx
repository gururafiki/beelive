import { Redirect, router } from 'expo-router'
import House from 'lucide-react-native/icons/house'
import Right from 'lucide-react-native/icons/chevron-right'
import { Pressable, View } from 'react-native'
import { choose, NOTHING, useChoices } from '@/choices'
import { Foot, Screen, useWide } from '@/components/parts'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'
import { WishLine } from '@/components/WishLine'
import { search } from '@/search'
import { areas, count, haveAll, homeWords, inSentence, unit } from '@/words'

export default function List() {
  const choices = useChoices(), { level } = choices, { wishes, without, all, list } = search(choices), home = homeWords(choices)
  const strictest = wishes.reduce((best, wish) => (without[wish.id] > (without[best?.id] ?? 0) ? wish : best), wishes[0]), more = without[strictest?.id]
  const musts = wishes.filter(({ must }) => must), nice = wishes.filter(({ must }) => !must)
  if (useWide()) return <Redirect href="/" />
  return (
    <Screen foot={<Foot big={count(all)} small={haveAll(all, level)} more={musts.length ? `${count(list.length)} ${list.length === 1 ? 'has' : 'have'} the must-haves` : undefined} label="Show them" to="/map" />}>
      <View>
        <Text variant="title">Your wishes</Text>
        <Text variant="body" className="mt-1 text-soft">{more ? `Your strictest wish is ${inSentence(strictest)}: ${count(more)} more ${unit(more, level)} without it.` : all ? 'No single wish stands in your way.' : `No ${unit(1, level)} has it all. Take two wishes out to see more.`}</Text>
      </View>
      <View role="group" aria-label="Must have" className="-mx-1 rounded-[20px] bg-mint px-3.5 pb-1.5 pt-3">
        <Text variant="head">Must have</Text>
        <Text variant="soft" className="mb-1">Areas without these are left out.</Text>
        <Pressable role="button" onPress={() => router.push('/')} className="min-h-12 flex-row items-center gap-3">
          <View className="size-[34px] items-center justify-center rounded-[11px] bg-white"><Icon as={House} className="size-[21px]" /></View>
          <View className="flex-1"><Text className="font-strong text-[16px] leading-[1.2]">{home.name}</Text><Text variant="soft" className="text-[13.5px]">{home.details}</Text></View>
          <Icon as={Right} className="text-soft" />
        </Pressable>
        {musts.map((wish) => <WishLine key={wish.id} wish={wish} />)}
      </View>
      {nice.length > 0 && (
        <View role="group" aria-label="Nice to have" className="-mx-1 rounded-[20px] bg-[#f4f6f5] px-3.5 pb-1.5 pt-3">
          <Text variant="head">Nice to have</Text>
          <Text variant="soft" className="mb-1">An area may miss some. You’ll see which.</Text>
          {nice.map((wish) => <WishLine key={wish.id} wish={wish} />)}
        </View>
      )}
      <Pressable role="button" onPress={() => { choose(NOTHING); router.push('/') }} className="min-h-11 justify-center self-center"><Text className="font-strong text-[16px] text-red underline">Start again</Text></Pressable>
    </Screen>
  )
}
