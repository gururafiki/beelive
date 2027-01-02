// The Neighborhood picture on top of the screens, with the buttons that float on it
import { router, useGlobalSearchParams, usePathname, type Href } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import type { LucideIcon } from 'lucide-react-native'
import Back from 'lucide-react-native/icons/chevron-left'
import Clock from 'lucide-react-native/icons/clock'
import MapIcon from 'lucide-react-native/icons/map'
import Plus from 'lucide-react-native/icons/plus'
import Scale from 'lucide-react-native/icons/scale'
import { useEffect, useRef } from 'react'
import { useWindowDimensions, View } from 'react-native'
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { getTimes } from 'suncalc'
import { LOGO, LOGO_AT_NIGHT, NAME } from '@/brand'
import { choose, NOTHING, useChoices } from '@/choices'
import { find } from '@/data'
import { cn } from '@/lib/utils'
import { ANY_DISTANCE, search, type Choices } from '@/search'
import { Drawing } from '@/street/Drawing'
import { mine, ofArea } from '@/street/pictures'
import { Street } from '@/street/Street'
import { areas, inSentence } from '@/words'
import { pageOf } from '@/wishes'
import { goBack } from './parts'
import { Button } from './ui/button'
import { Icon } from './ui/icon'
import { Text } from './ui/text'

// How high the picture is on each screen, where the street runs, how tall a home may be, and where the sun stands
const SIZES: Record<string, { height: number; ground: number; tall: number; sun: [number, number] }> = {
  home: { height: 204, ground: 154, tall: 130, sun: [0.83, 68] },
  way: { height: 182, ground: 136, tall: 104, sun: [0.55, 22] },
  add: { height: 210, ground: 162, tall: 122, sun: [0.87, 74] },
  wish: { height: 246, ground: 192, tall: 150, sun: [0.82, 26] },
  list: { height: 246, ground: 192, tall: 136, sun: [0.87, 78] },
  area: { height: 274, ground: 218, tall: 140, sun: [0.87, 84] },
  panel: { height: 178, ground: 140, tall: 112, sun: [0.54, 0] }, // everything at once, on a computer
}
const lower = ({ height, ground, tall, sun: [x, y] }: (typeof SIZES)[string], k: number): (typeof SIZES)[string] => ({ height: height * k, ground: ground * k, tall: tall * k, sun: [x, y * k] }) // for a phone held sideways
const STEPS = ['home', 'way', 'add']
const isDark = (now = new Date()) => { const { sunrise, sunset } = getTimes(now, 51.5, -0.12); return now < sunrise! || now > sunset! } // in London

export function Header({ width, wide, ready }: { width: number; wide: boolean; ready: boolean }) {
  const [, path, id] = usePathname().split('/'), { look } = useGlobalSearchParams<{ look?: string }>()
  const choices = useChoices(), { top } = useSafeAreaInsets(), still = useReducedMotion()
  const page = path || (wide ? 'panel' : 'home'), size = lower(SIZES[page] ?? SIZES.list, useWindowDimensions().height < 560 ? 0.55 : 1), above = wide ? 44 : top, step = wide ? 0 : STEPS.indexOf(page) + 1
  const result = ready ? search(choices) : undefined, { minutes } = choices.places[0], late = page !== 'way' ? 0 : minutes > 90 ? 1.2 : Math.max(0, (minutes - 15) / 75)
  const { picture, party } = show()

  function show() {
    if (!result) return { picture: mine({ ...choices, wishes: {} }, { focus: 'home', musts: [] }) } // the wishes appear once the numbers are here
    if (page === 'area') {
      const { level, area } = find(id, choices.level), all = { ...choices, level }, found = search(all)
      return { picture: ofArea(all, found, area, { focus: look?.startsWith('to_') ? 'way' : (look ?? 'all') }), party: found.wishes.length > 0 && !found.misses[area]?.length }
    }
    const focus = page === 'wish' ? id : ['home', 'way'].includes(page) ? page : page === 'panel' && !result.wishes.length ? 'home' : 'all'
    const picture = mine(choices, { focus, awake: !result.all })
    const musts = ['home', 'way'].includes(page) ? [] : page === 'wish' ? picture.musts.filter((must) => must === id || (id === 'outstanding_primary' && must === 'primary_results')) : picture.musts
    return { picture: { ...picture, musts } }
  }
  const open = (wish: string) => page === 'area' ? router.setParams({ look: wish === look || wish === 'home' ? undefined : wish })
    : router.push(['home', 'price', 'sold'].includes(wish) ? '/' : wish === 'way' ? '/way' : pageOf(wish))
  const press = useRef(open) // things in the picture are only drawn again if they change, so they look here for what a tap does on this page
  useEffect(() => { press.current = open })

  const night = page !== 'way' && isDark()

  return (
    <Animated.View className="overflow-hidden" style={{ height: page in SIZES ? size.height + above : 0, transitionProperty: 'height', transitionDuration: still ? 0 : 600, transitionTimingFunction: cubicBezier(0.3, 0.85, 0.3, 1) } as any}>
      <Street picture={picture} width={width} height={size.height + above} ground={size.ground + above} tall={size.tall} least={page === 'area' ? 0.6 : 0.62}
        sun={[size.sun[0] * width, size.sun[1] + above]} late={late} night={night} party={party} onPress={['home', 'way'].includes(page) ? undefined : (wish) => press.current(wish)} />
      <StatusBar style={(night || late > 1) && page in SIZES ? 'light' : 'dark'} />
      {page in SIZES && <View className="absolute inset-x-5 h-11 flex-row items-center justify-between" style={{ top: wide ? 18 : above + 10 }}>
        <View className="flex-row items-center gap-3">
          {!['home', 'panel'].includes(page) && <Button variant="white" size="round" aria-label="Back" onPress={() => goBack('/')}><Icon as={Back} strokeWidth={2.4} className="size-6" /></Button>}
          {page === 'panel' && <View className="flex-row items-center gap-2"><Drawing xml={`<svg width="34" height="34" viewBox="0 0 34 34">${night ? LOGO_AT_NIGHT : LOGO}</svg>`} width={34} height={34} /><Text className={cn('font-heading text-[25px]', night ? 'text-white' : 'text-brand')}>{NAME}</Text></View>}
          {step > 0 && <Steps now={step} />}
        </View>
        {step > 0 && <Pill icon={MapIcon} name="Map" to="/map" />}
        {page === 'list' && <Pill icon={Plus} name="Add" to="/add" />}
        {page === 'area' && <Pill icon={Scale} name="Compare" to={`/compare/${id}`} />}
        {page === 'panel' && <Button variant="white" size="pill" onPress={() => choose(NOTHING)}><Text>Start again</Text></Button>}
      </View>}
      {result?.all === 0 && page !== 'area' && page in SIZES && <NothingFits choices={choices} top={wide ? 70 : above + 62} />}
      {page === 'way' && <View className="absolute left-3.5 h-7 flex-row items-center gap-1.5 rounded-full bg-white px-2.5" style={{ top: size.height + above - 60 }}><Icon as={Clock} className="size-[18px]" /><Text className="font-strong text-[14px] text-brand">{homeBy(minutes)}</Text></View>}
    </Animated.View>
  )
}

const Pill = ({ icon, name, to }: { icon: LucideIcon; name: string; to: Href }) => <Button variant="white" size="pill" onPress={() => router.push(to)}><Icon as={icon} /><Text>{name}</Text></Button>

function homeBy(minutes: number) {
  const clock = 18 * 60 + minutes
  return minutes && minutes < ANY_DISTANCE ? `Home by ${Math.floor(clock / 60)}:${`${clock % 60}`.padStart(2, '0')}` : 'Home after dark'
}

// Three small houses: the one of this step and the ones before have their light on
const Steps = ({ now }: { now: number }) => (
  <View role="img" aria-label={`Step ${now} of 3`} className="flex-row gap-1">
    {[1, 2, 3].map((step) => <Drawing key={step} width={24} height={25} xml={`<svg width="24" height="25" viewBox="0 0 24 25"><path d="M2 11L12 2l10 9v12H2z" fill="#FFFFFF" fill-opacity="${step <= now ? 1 : 0.33}" stroke="#0F4C43" stroke-opacity="${step === now ? 1 : 0.4}" stroke-width="2" stroke-linejoin="round"/>${step <= now ? '<rect x="8.5" y="13" width="7" height="6" rx="1" fill="#FFC83D"/>' : ''}</svg>`} />)}
  </View>
)

// Which wish is the easiest to give up?
function NothingFits({ choices, top }: { choices: Choices; top: number }) {
  const { wishes, without } = search(choices), worst = wishes.reduce((best, wish) => (without[wish.id] > (without[best?.id] ?? 0) ? wish : best), wishes[0])
  return (
    <View className="absolute inset-x-5 rounded-[17px] bg-white px-3.5 py-2 shadow-[0_6px_18px_#1e2f3326]" style={{ top }}>
      <Text variant="body" className="text-[14.5px]"><Text className="font-strong text-[14.5px]">Nothing fits. </Text>{without[worst?.id] ? `Without ${inSentence(worst)}: ${areas(without[worst.id], choices.level)}.` : 'Take two wishes out.'}</Text>
    </View>
  )
}
