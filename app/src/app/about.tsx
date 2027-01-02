// Where all the numbers come from, because their owners ask for these lines. And how to get the app.
import { Link } from 'expo-router'
import { Platform, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ANDROID_APP, NAME } from '@/brand'
import { NEW_TAB, PageTitle } from '@/components/parts'
import { Text } from '@/components/ui/text'
import { data } from '@/data'

export default function About() {
  const { top, bottom } = useSafeAreaInsets(), { sources, licences } = data.catalogue
  return (
    <ScrollView className="flex-1 bg-white" contentContainerClassName="gap-4 px-5" contentContainerStyle={{ paddingTop: top + 10, paddingBottom: bottom + 24 }}>
      <PageTitle back="/">Where the numbers come from</PageTitle>
      <Text variant="body">{NAME} uses open data about London and 29 districts around it. Your choices stay on your device. The numbers are averages for whole areas, so please look at a home and its street yourself before you decide.</Text>
      {Platform.OS !== 'ios' && <View className="gap-2 rounded-[20px] bg-mint p-4">
        <Text variant="head">{NAME} on your phone</Text>
        <Away to={ANDROID_APP}>{Platform.OS === 'web' ? 'Android: get the app' : 'Get the newest version'}</Away>
        <Text variant="soft">Open the file that you get. Your phone asks once if your browser may install apps. Your wishes stay when you get a newer version.</Text>
        {Platform.OS === 'web' && <><Text className="font-strong leading-[1.25]">iPhone: put this page on your Home Screen</Text>
          <Text variant="soft">In Safari, tap the three dots, Share, View More and “Add to Home Screen”. On an older iPhone, Share is at the bottom of the screen. {NAME} gets its own icon and opens like an app.</Text></>}
      </View>}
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
