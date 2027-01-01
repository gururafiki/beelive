import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import { toggleMust, useChoices } from '@/choices'
import { search, type Wish } from '@/search'
import { areas, unit, wishName } from '@/words'
import { iconOf } from '@/wishes'
import { Icon } from './ui/icon'
import { Switch } from './ui/switch'
import { Text } from './ui/text'

// A wish with what it costs you, and a switch for "must have"
export function WishLine({ wish, pale = 'bg-white' }: { wish: Wish; pale?: string }) {
  const choices = useChoices(), { without, all } = search(choices), { id, must } = wish, more = without[id], name = wishName(wish, choices)
  const page = id === 'price' || id === 'sold' ? '/' : id.startsWith('to_') ? '/way' : (`/wish/${id === 'primary_results' ? 'outstanding_primary' : id}` as const)
  return (
    <View className="min-h-12 flex-row items-center gap-3">
      <Pressable role="button" onPress={() => router.push(page)} className="min-h-11 flex-1 flex-row items-center gap-3">
        <View className={`size-[34px] items-center justify-center rounded-[11px] ${pale}`}><Icon as={iconOf(id)} className="size-[21px]" /></View>
        <View className="shrink">
          <Text className="font-strong text-[16px] leading-[1.2]">{name}</Text>
          <Text variant="soft" className="text-[13.5px]">{more ? `+${areas(more, choices.level)} without it` : all ? `costs you no ${unit(1, choices.level)}` : 'not enough on its own'}</Text>
        </View>
      </Pressable>
      <Switch aria-label={`Must have: ${name}`} checked={must} onCheckedChange={() => toggleMust(id.startsWith('to_') ? 'way' : id)} />
    </View>
  )
}
