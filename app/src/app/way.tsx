import { Redirect, router } from 'expo-router'
import TrainFront from 'lucide-react-native/icons/train-front'
import { View } from 'react-native'
import { useChoices } from '@/choices'
import { AreaMap } from '@/components/AreaMap'
import { Foot, Screen, useWide } from '@/components/parts'
import { Icon } from '@/components/ui/icon'
import { Text } from '@/components/ui/text'
import { BANDS, Change, Changes, reachable, SecondPlace, SHADES, Train, wayText } from '@/components/WayForm'
import { data, station } from '@/data'
import { ANY_DISTANCE, search } from '@/search'
import { count, whichOnes } from '@/words'

export default function Way() {
  const choices = useChoices(), result = search(choices), { level, places: [first, second] } = choices, limit = first.minutes || ANY_DISTANCE
  const ways = reachable(choices), inReach = ways.flatMap((way, area) => (way != null && way <= limit ? [area] : []))
  if (useWide()) return <Redirect href="/" />
  return (
    <Screen foot={<Foot big={count(result.all)} small={whichOnes(result, level)} label="Next" to="/add" />}>
      <Text variant="title">Your way home</Text>
      <View className="flex-row items-center gap-3 rounded-2xl bg-mint py-1.5 pl-2.5 pr-3.5">
        <View className="size-9 items-center justify-center rounded-full bg-brand"><Icon as={TrainFront} className="size-[22px] text-white" /></View>
        <View className="flex-1"><Text className="font-strong leading-[1.2]">From {station(first.station)!.name}</Text><Text variant="soft">by train, Tube, tram and bus, around 6 pm</Text></View>
        <Change place={1} />
      </View>
      <View className="h-[30px] flex-row items-center justify-between"><Text variant="head">How long may it take?</Text><Text testID="way" variant="big" className="shrink-0">{wayText(first.minutes)}</Text></View>
      <Train />
      <Changes place={0} />
      <View className="overflow-hidden rounded-[20px]" style={{ height: second ? 128 : 196 }}>
        <AreaMap still level={level} from={first.station} fit={inReach.map((area) => data[level].centre[area])} space={{ top: 24, bottom: 44, left: 40, right: 40 }}
          colours={ways.map((way) => (way == null || way > limit ? null : SHADES.at(BANDS.findIndex((band) => way <= band))!))} />
        <Text className="absolute bottom-1.5 left-3 text-[10.5px] text-soft">© OpenMapTiles © OpenStreetMap</Text>
      </View>
      <SecondPlace />
    </Screen>
  )
}
