// Small parts that several screens share
import { router, useRoute, type Href } from 'expo-router'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Pressable, ScrollView, TextInput, useWindowDimensions, View, type HostInstance, type ScrollViewInstance } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Check from 'lucide-react-native/icons/check'
import Left from 'lucide-react-native/icons/chevron-left'
import Right from 'lucide-react-native/icons/chevron-right'
import Palette from 'lucide-react-native/icons/palette'
import Search from 'lucide-react-native/icons/search'
import { useChoices } from '@/choices'
import { useShown } from '@/colours'
import { cn } from '@/lib/utils'
import { metric } from '@/search'
import { pageOf } from '@/wishes'
import { Button } from './ui/button'
import { Icon } from './ui/icon'
import { Text } from './ui/text'

// A computer has space for the map next to everything else
export const COLUMN = 420
export const useWide = () => useWindowDimensions().width >= 1024

// For every link to another website. The router hands "target" over to a button by a name that react-native-web doesn't know.
export const NEW_TAB = { target: '_blank', hrefAttrs: { target: '_blank' } } as const

export const goBack = (otherwise: Href) => (router.canGoBack() ? router.back() : router.replace(otherwise))

// The two areas that you compare. While you choose one of them, only the other one is there.
export type Pair = { id?: string; with?: string }
export const compare = (pair: Pair, chosen: string) => { if (chosen !== (pair.id ?? pair.with)) router.dismissTo({ pathname: '/compare/[id]', params: { id: pair.id ?? chosen, with: pair.with ?? chosen } }) }

// The first line of a page without a picture
export const PageTitle = ({ back, children }: { back: Href; children: string }) => (
  <View className="flex-row items-center gap-3">
    <Button variant="mint" size="round" aria-label="Back" onPress={() => goBack(back)}><Icon as={Left} strokeWidth={2.4} className="size-6" /></Button>
    <Text variant="title" className="shrink text-[25px]">{children}</Text>
  </View>
)

export const SearchField = ({ label, placeholder, value, onChange, autoFocus }: { label: string; placeholder: string; value: string; onChange: (text: string) => void; autoFocus?: boolean }) => (
  <View className="mb-2 mt-4 h-[52px] flex-row items-center gap-2.5 rounded-2xl bg-mint px-4">
    <Icon as={Search} />
    <TextInput autoFocus={autoFocus} value={value} onChangeText={onChange} placeholder={placeholder} aria-label={label} autoCorrect={false} className="h-full min-w-0 flex-1 font-body text-[17px] text-ink outline-none" placeholderTextColor="#54666a" />
  </View>
)

// When you come back to a page or open the one of another area, what you opened or tapped is still open, and you are at the same topic.
const kept = new Map<string, unknown>(), topics = new Map<string, HostInstance>(), left: Record<string, { y: number; topic?: string; above?: number }> = {}
export function useKept<Value>(name: string, first: Value) {
  const [value, setValue] = useState((kept.get(name) as Value) ?? first)
  return [value, (value: Value) => { kept.set(name, value); setValue(value) }] as const
}
export const topic = (name: string) => (view: HostInstance | null) => { if (view) topics.set(name, view); else topics.delete(name) }

// The white sheet below the picture, and the line at its end that always says how many areas there are.
// The browser reports the last movement 100 ms later. If the page is gone by then, it would say 0.
// Pages with the same "place" open where you left the last one of them, and a title stays visible while you read. If something else shall "show", it is at the top.
export function Screen({ children, foot, title, place, show }: { children: ReactNode; foot?: ReactNode; title?: string; place?: string; show?: string }) {
  const sheet = useRef<ScrollViewInstance>(null), shown = useRef(show), stopped = useRef(NaN), [stuck, stick] = useState(false), route = useRoute(), key = place ?? route.key, calm = useReducedMotion()
  const top = (view: HostInstance, from: HostInstance = sheet.current!) => view.getBoundingClientRect().top - from.getBoundingClientRect().top
  // While the picture above still unfolds, the sheet can't scroll to the end of a page. It goes on with its next size, unless you have moved it from where it "stopped".
  const go = () => {
    const page = sheet.current!.getInnerViewRef()!, { y, topic = '', above = 0 } = left[key] ?? { y: 0 }, view = topics.get(topic), to = view ? top(view, page) - above : y
    sheet.current!.scrollTo({ y: to, animated: false })
    stopped.current = to + top(page) > 1 ? -top(page) : NaN
  }
  useLayoutEffect(go, [key, title])
  useEffect(() => {
    if (show !== shown.current && left[key]?.y > 150) sheet.current?.scrollTo({ y: 0, animated: !calm })
    shown.current = show
  }, [show])
  const remember = (y: number) => {
    stick(y > 12)
    if (!sheet.current || Math.abs(y - stopped.current) < 1) return
    stopped.current = NaN
    const [last] = [...topics].map(([topic, view]) => ({ topic, above: top(view) })).filter(({ above }) => above < 90).sort((a, b) => b.above - a.above)
    left[key] = { y, ...last }
  }
  return (
    <View className="-mt-6 flex-1 overflow-hidden rounded-t-[26px] bg-white">
      <ScrollView ref={sheet} onLayout={() => { if (stopped.current >= 0) go() }} onScroll={({ nativeEvent }) => remember(nativeEvent.contentOffset.y)} scrollEventThrottle={16} stickyHeaderIndices={title ? [0] : undefined} className="flex-1" contentContainerClassName={cn('w-full max-w-[600px] gap-3 self-center px-5 pb-5', !title && 'pt-4')} showsVerticalScrollIndicator={false}>
        {!!title && <View className={cn('-mx-5 -mb-3 bg-white px-5 pb-1 pt-4 transition-shadow', stuck && 'shadow-[0_8px_12px_-8px_#1e2f3340]')}><Text variant="title" className={title.length > 22 ? 'text-[22px]' : 'text-[28px]'}>{title}</Text></View>}
        {children}
      </ScrollView>
      {foot}
    </View>
  )
}

export function Foot({ big, small, more, label, to }: { big: string; small: string; more?: string; label: string; to: Href | (() => void) }) {
  const { bottom } = useSafeAreaInsets()
  return (
    <View className="bg-white shadow-[0_-8px_24px_#1e2f3314]" style={{ paddingBottom: Math.max(bottom, 14) }}>
      <View className="w-full max-w-[600px] flex-row items-center justify-between gap-3.5 self-center px-5 pt-3">
        <View className="shrink">
          <Text testID="count" aria-live="polite" numberOfLines={1} className="font-heading text-[21px] leading-[1.1] min-[360px]:text-[29px]">{big}</Text>
          <Text variant="soft" className="text-[14.5px] leading-[1.15]">{small}</Text>
          {!!more && <Text variant="soft" className="mt-0.5 text-[13px] leading-[1.15]">{more}</Text>}
        </View>
        <Button className="min-w-[130px] px-3.5 min-[360px]:min-w-[166px]" onPress={() => (typeof to === 'function' ? to() : router.push(to))}><Text>{label}</Text></Button>
      </View>
    </View>
  )
}

// A few choices next to each other. "more" is a small second line, such as the number of areas.
export type Chip<Key> = { key: Key; name: string; more?: string }
export function Chips<Key extends string | number>({ options, value, onChange, className, pale = 'bg-mint' }: {
  options: Chip<Key>[]; value?: Key; onChange: (key: Key) => void; className?: string; pale?: string
}) {
  return (
    <View className={cn('flex-row gap-1.5', className)}>
      {options.map(({ key, name, more }) => (
        <Pressable key={key} role="button" aria-pressed={key === value} onPress={() => onChange(key)}
          className={cn('min-h-11 min-w-10 flex-1 items-center justify-center rounded-[13px] px-1 py-1.5 transition-colors', key === value ? 'bg-brand' : pale)}>
          <Text numberOfLines={1} className={cn('font-strong text-[15.5px] leading-[1.2]', key === value ? 'text-white' : 'text-brand')}>{name}</Text>
          {!!more && <Text numberOfLines={1} variant="soft" className={cn('text-[13px] leading-[1.2]', key === value && 'text-[#ddf0e8]')}>{more}</Text>}
        </Pressable>
      ))}
    </View>
  )
}

// A picture that you can tap, with its name below
export function Tile({ name, on, tick, height = 72, sky = '#BFE3EC', centred, onPress, children }: {
  name: string; on: boolean; tick?: boolean; height?: number; sky?: string; centred?: boolean; onPress: () => void; children: ReactNode
}) {
  return (
    <Pressable role="button" aria-pressed={on} onPress={onPress} className="flex-1">
      <View className="items-center justify-end overflow-hidden rounded-[15px] transition-colors" style={{ height, backgroundColor: sky }}>{children}</View>
      {on && <View className="pointer-events-none absolute -inset-x-1 -top-1 rounded-[19px] border-[2.5px] border-brand" style={{ height: height + 8 }} />}
      {on && tick && <View className="absolute right-1.5 top-1.5 size-6 items-center justify-center rounded-full bg-brand"><Icon as={Check} strokeWidth={3} className="size-4 text-white" /></View>}
      <Text className={cn('mt-2 font-strong text-[14.5px] leading-[1.18]', centred && '-mx-2 text-center')}>{name}</Text>
    </Pressable>
  )
}

// A line that opens. Closed, it still says what is inside or what you chose. A number inside a section has a rank.
export function Fold({ name, value, about, rank, children }: { name: string; value?: string; about?: string; rank?: 'best' | 'worst' | 'none'; children: ReactNode }) {
  const [open, setOpen] = useKept(name, false)
  return (
    <View ref={topic(name)} className="border-t border-line">
      <Pressable role="button" aria-expanded={open} onPress={() => setOpen(!open)} className="min-h-[46px] flex-row items-center justify-between gap-3 py-2">
        <View className="shrink"><Text variant={rank ? undefined : 'head'} className={cn(rank && 'text-[16px] leading-[1.2]')}>{name}</Text>{!!about && <Text variant="soft">{about}</Text>}</View>
        <View className="flex-row items-center gap-1.5">
          {!!value && <Text className={cn('text-[15.5px] text-soft', rank && '-mr-0.5 rounded-lg px-1.5 py-0.5 font-strong text-ink', rank === 'best' && 'bg-mint text-brand', rank === 'worst' && 'bg-warn-pale text-warn')}>{value}</Text>}
          <Icon as={Right} strokeWidth={2.4} className={cn('size-[18px] text-soft transition-transform', open && 'rotate-90')} />
        </View>
      </Pressable>
      {open && <View className="gap-2 pb-3.5">{children}</View>}
    </View>
  )
}

// What you can do with a number
export function Actions({ id, variant = 'mint' }: { id: string; variant?: 'mint' | 'white' }) {
  const { wishes } = useChoices(), wide = useWide()
  return (
    <View className="flex-row gap-2">
      {metric(id).filter !== false && <Button size="pill" variant={variant} onPress={() => router.push(pageOf(id))}><Text>{id in wishes ? 'Change your wish' : 'Make it a wish'}</Text></Button>}
      <Button size="pill" variant={variant} onPress={() => { useShown.setState({ id }); if (!wide) router.push('/map') }}><Icon as={Palette} /><Text>On the map</Text></Button>
    </View>
  )
}

// A row of bars, such as how many areas have each price. "fill" gives the colour of a bar.
export function Bars({ values, height, fill, gap = 2 }: { values: number[]; height: number; fill: (at: number) => string; gap?: number }) {
  const most = Math.max(...values, 1)
  return (
    <View aria-hidden className="flex-row items-end" style={{ height, gap }}>
      {values.map((n, at) => <View key={at} className={cn('flex-1 rounded-t-[3px] transition-all duration-300', fill(at))} style={{ height: Math.max(2, Math.round((n / most) * height)) }} />)}
    </View>
  )
}
