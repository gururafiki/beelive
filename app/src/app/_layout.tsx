import '../../global.css'
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium'
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold'
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold'
import { useFonts } from 'expo-font'
import { Slot, useGlobalSearchParams, usePathname } from 'expo-router'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { useChoices } from '@/choices'
import { Header } from '@/components/Header'
import { COLUMN, Screen, useWide, type Pair } from '@/components/parts'
import { Places } from '@/components/Places'
import { Text } from '@/components/ui/text'
import { load, loadStation } from '@/data'
import { cn } from '@/lib/utils'

async function start() {
  await useChoices.persist.rehydrate()
  await Promise.all([load(), ...useChoices.getState().places.map(({ station }) => loadStation(station))])
}

// The picture is on top of every screen. On a computer the map stays open next to it.
export default function Layout() {
  const [fonts] = useFonts({ Figtree_500Medium, Figtree_700Bold, Gabarito_700Bold }), [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const { width } = useWindowDimensions(), wide = useWide(), [, page] = usePathname().split('/'), onMap = page === 'map' && !wide, choices = useChoices(), map = useRef<ReactNode>(null)
  // The area whose page is open, or the two that you compare. Then the map helps to choose the second one, or the one that is still missing.
  const { id, with: other } = useGlobalSearchParams<Pair>(), stays = page === 'compare' ? undefined : other, comparing = ['compare', 'choose', 'map'].includes(page) && !!(id || other)
  const pair = useMemo(() => (comparing ? { id, with: stays } : undefined), [comparing, id, stays])
  useEffect(() => { start().then(() => setState('ready'), (error) => { console.error(error); setState('failed') }) }, [])
  if (!fonts) return null
  // The map stays in memory, so that you come back to the same place. While you can't see it, it doesn't change.
  if (state === 'ready' && (wide || onMap)) map.current = <Places choices={choices} wide={wide} pair={pair} open={wide && (pair || ['area', 'prices'].includes(page)) ? [id, other].filter((one) => one != null) : []} />
  return (
    <View className="flex-1 bg-white">
      <View className={cn('z-10 flex-1 bg-white', wide && 'shadow-[0_0_30px_#1e2f3326]', onMap && 'hidden')} style={wide && { maxWidth: COLUMN }}>
        <Header width={wide ? COLUMN : width} wide={wide} ready={state === 'ready'} />
        {state === 'ready' ? <Slot /> : (
          <Screen>
            <Text variant="title">{state === 'loading' ? 'Opening your street …' : 'The numbers didn’t arrive'}</Text>
            <Text variant="body">{state === 'loading' ? 'Counting homes, schools and parks in 1,194 areas.' : 'Please check your internet connection and open the page again.'}</Text>
          </Screen>
        )}
      </View>
      <View className={cn('absolute inset-0', !wide && !onMap && 'invisible')} style={{ left: wide ? COLUMN : 0 }}>{map.current}</View>
    </View>
  )
}
