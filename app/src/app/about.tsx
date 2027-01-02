// Where all the numbers come from. Their owners ask for these lines.
import { Link } from 'expo-router'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { NAME } from '@/brand'
import { NEW_TAB, PageTitle } from '@/components/parts'
import { Text } from '@/components/ui/text'
import { data } from '@/data'

export default function About() {
  const { top, bottom } = useSafeAreaInsets(), { sources, licences } = data.catalogue
  return (
    <ScrollView className="flex-1 bg-white" contentContainerClassName="gap-4 px-5" contentContainerStyle={{ paddingTop: top + 10, paddingBottom: bottom + 24 }}>
      <PageTitle back="/">Where the numbers come from</PageTitle>
      <Text variant="body">{NAME} uses open data about London and 29 districts around it. Your choices stay on your device. The numbers are averages for whole areas, so please look at a home and its street yourself before you decide.</Text>
      {Object.values(sources).map(({ name, url, date, credit, licences: under }) => (
        <View key={name} className="gap-1 border-t border-line pt-3">
          <Away to={url}>{name}</Away>
          <Text variant="soft">{date}</Text>
          <Text variant="soft">{credit}</Text>
          {under.map((licence) => <Away key={licence} to={licences[licence].url} small>{licences[licence].name}</Away>)}
        </View>
      ))}
      <View className="gap-1 border-t border-line pt-3">
        <Away to="https://openfreemap.org">Map: OpenFreeMap</Away>
        <Text variant="soft">© OpenMapTiles. Data from OpenStreetMap.</Text>
        <Away to="https://www.openstreetmap.org/copyright" small>Copyright of OpenStreetMap</Away>
      </View>
    </ScrollView>
  )
}

const Away = ({ to, small, children }: { to: string; small?: boolean; children: string }) => (
  <Link href={to as `https://${string}`} {...NEW_TAB}><Text className={small ? 'text-[14px] leading-[1.25] text-brand underline' : 'font-strong leading-[1.25] text-brand underline'}>{children}</Text></Link>
)
