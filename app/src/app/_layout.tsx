import '../../global.css'
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium'
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold'
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold'
import { useFonts } from 'expo-font'
import { Slot, useGlobalSearchParams, usePathname } from 'expo-router'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Linking, Platform, useWindowDimensions, View } from 'react-native'
import { ANDROID_APP, NAME } from '@/brand'
import { useChoices } from '@/choices'
import { Header } from '@/components/Header'
import { COLUMN, Screen, useWide, type Pair } from '@/components/parts'
import { Places } from '@/components/Places'
import { Button } from '@/components/ui/button'
import { Text } from '@/components/ui/text'
import { load, loadStation, TooOld } from '@/data'
import { cn } from '@/lib/utils'

async function start() {
  await useChoices.persist.rehydrate()
  await Promise.all([load(), ...useChoices.getState().places.map(({ station }) => loadStation(station))])
}

// What you see until the numbers are here, and what you can do if they don't come
const WAITING = {
  loading: ['Opening your street …', 'Counting homes, schools and parks in 1,194 areas.'],
  failed: ['The numbers didn’t arrive', 'Please check your internet connection.', 'Try again'],
  old: [`There is a newer ${NAME}`, 'This one can’t read the newest numbers. Your wishes stay when you get the new one.', 'Get the new one'],
}

// The picture is on top of every screen. On a computer the map stays open next to it.
export default function Layout() {
  const [fonts] = useFonts({ Figtree_500Medium, Figtree_700Bold, Gabarito_700Bold }), [state, setState] = useState<keyof typeof WAITING | 'ready'>('loading')
  const { width } = useWindowDimensions(), wide = useWide(), [, page] = usePathname().split('/'), onMap = page === 'map' && !wide, choices = useChoices(), map = useRef<ReactNode>(null)
  // The area whose page is open, or the two that you compare. Then the map helps to choose the second one, or the one that is still missing.
  const { id, with: other } = useGlobalSearchParams<Pair>(), stays = page === 'compare' ? undefined : other, comparing = ['compare', 'choose', 'map'].includes(page) && !!(id || other)
  const pair = useMemo(() => (comparing ? { id, with: stays } : undefined), [comparing, id, stays])
  const begin = () => { setState('loading'); start().then(() => setState('ready'), (error) => { console.error(error); setState(error instanceof TooOld ? 'old' : 'failed') }) }
  const update = () => (Platform.OS === 'web' ? location.reload() : Linking.openURL(ANDROID_APP))
  useEffect(begin, [])
  if (!fonts) return null
  // The map stays in memory, so that you come back to the same place. While you can't see it, it doesn't change.
  if (state === 'ready' && (wide || onMap)) map.current = <Places choices={choices} wide={wide} pair={pair} open={wide && (pair || ['area', 'prices'].includes(page)) ? [id, other].filter((one) => one != null) : []} />
  return (
    <View className="flex-1 bg-white">
      <View className={cn('z-10 flex-1 bg-white', wide && 'shadow-[0_0_30px_#1e2f3326]', onMap && 'hidden')} style={wide && { maxWidth: COLUMN }}>
        <Header width={wide ? COLUMN : width} wide={wide} ready={state === 'ready'} />
        {state === 'ready' ? <Slot /> : (
          <Screen>
            <Text variant="title">{WAITING[state][0]}</Text>
            <Text variant="body">{WAITING[state][1]}</Text>
            {state !== 'loading' && <Button onPress={state === 'old' ? update : begin}><Text>{WAITING[state][2]}</Text></Button>}
          </Screen>
        )}
      </View>
      <View aria-hidden={!wide && !onMap} className={cn('absolute inset-0', !wide && !onMap && 'invisible')} style={{ left: wide ? COLUMN : 0 }}>{map.current}</View>
    </View>
  )
}
