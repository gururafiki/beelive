import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import { useChoices } from '@/choices'
import { Groups } from '@/components/Groups'
import { Foot, Screen } from '@/components/parts'
import { Button } from '@/components/ui/button'
import { Text } from '@/components/ui/text'
import { WishTile } from '@/components/WishTile'
import { search } from '@/search'
import { count, haveAll, optionName } from '@/words'
import { DRAWN, nameOf, pageOf } from '@/wishes'

export default function Add() {
  const choices = useChoices(), { all } = search(choices), latest = Object.keys(choices.wishes).filter((id) => id !== 'sold').at(-1)
  return (
    <Screen foot={<>
      {latest && (
        <View className="flex-row items-center gap-3 bg-mint py-1.5 pl-5 pr-3">
          <View className="flex-1"><Text numberOfLines={1} className="font-strong leading-[1.2]">{nameOf(latest)}</Text><Text variant="soft">{optionName(latest, choices)}</Text></View>
          <Button variant="white" size="pill" onPress={() => router.push(pageOf(latest))}><Text>Adjust</Text></Button>
        </View>
      )}
      <Foot big={count(all)} small={haveAll(all, choices.level)} label="Next" to="/list" />
    </>}>
      <Text variant="title" className="text-[27px]">What would you love nearby?</Text>
      <View className="flex-row flex-wrap gap-x-3 gap-y-4 pt-1.5">
        {Object.keys(DRAWN).map((id) => <View key={id} className="w-[30.5%] flex-auto"><WishTile id={id} /></View>)}
      </View>
      <View className="mt-3">
        <Text variant="head">Everything else</Text>
        <Text variant="soft" className="mb-3">These hang in your street as a flag.</Text>
        <Groups of={({ filter }, id) => filter !== false && !(id in DRAWN)} about={(ids) => ids.map(nameOf).join(', ')} value={(ids) => { const chosen = ids.filter((id) => id in choices.wishes).length; return chosen ? `${chosen} chosen` : '' }}>
          {(id) => (
            <Pressable role="button" onPress={() => router.push(pageOf(id))} className="min-h-11 flex-row items-center justify-between gap-3 border-t border-line py-1.5">
              <Text className="flex-1 leading-[1.2]">{nameOf(id)}</Text>
              <Text className="font-strong text-[15px] text-brand">{id in choices.wishes ? optionName(id, choices) : 'Add'}</Text>
            </Pressable>
          )}
        </Groups>
      </View>
    </Screen>
  )
}
