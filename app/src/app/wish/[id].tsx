import { useLocalSearchParams } from 'expo-router'
import { Pressable, View } from 'react-native'
import { setWish, toggleMust, useChoices } from '@/choices'
import { goBack } from '@/components/Header'
import { Foot, Screen } from '@/components/parts'
import { Switch } from '@/components/ui/switch'
import { Text } from '@/components/ui/text'
import { WishOptions } from '@/components/WishOptions'
import { WishTile } from '@/components/WishTile'
import { data } from '@/data'
import { isFact, metric, search } from '@/search'
import { Drawing } from '@/street/Drawing'
import { svg } from '@/street/svg'
import { count, haveAll } from '@/words'
import { DRAWN, nameOf } from '@/wishes'

// Good primary schools have two sides: what the inspectors say, and what the children know at the end.
const pages: Record<string, string[]> = { outstanding_primary: ['outstanding_primary', 'primary_results'] }

export default function Wish() {
  const { id } = useLocalSearchParams<{ id: string }>(), choices = useChoices(), { all } = search(choices), ids = pages[id] ?? [id]
  const back = () => goBack('/add')
  return (
    <Screen foot={<Foot big={count(all)} small={haveAll(all, choices.level)} label="Done" to={back} />}>
      <Text variant="title">{ids.length > 1 ? 'Schools nearby' : nameOf(id)}</Text>
      {ids.map((id) => {
        const { group, source, about = isFact(id) ? `Share of all ${group === 'homes' ? 'homes' : 'residents'}` : undefined } = metric(id), { name, date } = data.catalogue.sources[source]
        return (
          <View key={id} className="gap-3">
            {ids.length > 1 && <Text variant="head">{metric(id).name}</Text>}
            <WishOptions id={id} />
            {id in choices.wishes && <Must id={id} />}
            <Text variant="soft">{about?.replace(/\.?$/, '. ')}{name}, {date}.</Text>
          </View>
        )
      })}
      {DRAWN[id] && (
        <View className="border-t border-line pt-3">
          <Text variant="head" className="mb-2.5">Goes well with it</Text>
          <View className="flex-row gap-3">{DRAWN[id].goesWith.map((other) => <WishTile key={other} id={other} height={62} />)}</View>
        </View>
      )}
      {ids.some((id) => id in choices.wishes) && (
        <Pressable role="button" onPress={() => { ids.forEach((id) => setWish(id)); back() }} className="min-h-11 justify-center self-center"><Text className="font-strong text-[16px] text-red underline">Take this wish out</Text></Pressable>
      )}
    </Screen>
  )
}

function Must({ id }: { id: string }) {
  const on = useChoices().musts.includes(id)
  return (
    <View className="flex-row items-center justify-between border-t border-line pt-2">
      <View className="shrink">
        <View className="flex-row items-center gap-1.5"><Drawing xml={svg('star', 0.95)} width={20} height={19} /><Text className="font-strong leading-[1.2]">Must have</Text></View>
        <Text variant="soft">{on ? 'Areas without it are left out.' : 'Areas may miss it. You’ll see which.'}</Text>
      </View>
      <Switch aria-label="Must have" checked={on} onCheckedChange={() => toggleMust(id)} />
    </View>
  )
}
