// Houses that count: ten for "so many of ten homes", and one for each of your wishes
import { Pressable, View } from 'react-native'
import { cn } from '@/lib/utils'
import { Drawing } from '@/street/Drawing'
import { svg } from '@/street/svg'
import type { Mark } from '@/words'
import { Icon } from './ui/icon'
import { Text } from './ui/text'

const HOUSE = (fill: string, window: string) => `<path d="M2 9.500L11 2l9 7.500V21H2z" fill="${fill}"/><rect x="7.500" y="11" width="7" height="6.500" rx="1" fill="${window}"/>`

export function TenHouses({ lit, size = 24, wrong }: { lit: number; size?: number; wrong?: boolean }) {
  const [on, off] = wrong ? ['#C9822B', '#EBDDBE'] : ['#1F7A68', '#CFE0DA']
  const houses = Array.from({ length: 10 }, (_, at) => `<g transform="translate(${at * 25} 0)">${at < lit ? HOUSE(on, '#FFDB7D') : HOUSE(off, '#FFFFFF')}</g>`).join('')
  return <Drawing xml={`<svg xmlns="http://www.w3.org/2000/svg" width="${size * 11.1}" height="${size}" viewBox="0 0 247 22" preserveAspectRatio="xMinYMid meet">${houses}</svg>`} width={size * 11.1} height={size} />
}

// The light is on if the area has it. Otherwise the house is only a dashed line.
const line = (good: boolean, width: number, dash: string) => (good ? `fill="#1F7A68" stroke="#1F7A68" stroke-width="${width}"` : `fill="#FFFFFF" stroke="#7D9093" stroke-width="${width}" stroke-dasharray="${dash}"`)

export function WishHouse({ mark: { icon, name, value, good, must }, on, onPress }: { mark: Mark; on: boolean; onPress: () => void }) {
  const outline = line(good, 2.4, '4 3.4')
  return (
    <Pressable role="button" aria-pressed={on} aria-label={`${name}: ${value}${good ? '' : ', missing'}`} onPress={onPress} className="min-h-[82px] items-center">
      <View className={cn('h-[58px] w-[46px] items-center transition-transform', on && '-translate-y-[5px]')}>
        <Drawing width={46} height={58} xml={`<svg xmlns="http://www.w3.org/2000/svg" width="46" height="58" viewBox="0 0 46 58"><path d="M32 3h7v14h-7z" ${outline}/><path d="M2 21L23 4L44 21V56H2z" ${outline} stroke-linejoin="round"/><rect x="9.500" y="21" width="27" height="27" rx="7" fill="${good ? '#FFDB7D' : '#EEF2F1'}"/></svg>`} />
        <View className="absolute top-6"><Icon as={icon} strokeWidth={2.1} className={cn('size-[21px]', good ? 'text-[#123f37]' : 'text-soft')} /></View>
        {must && <View className="absolute -left-[5px] -top-px"><Drawing xml={svg('star', 0.72)} width={17} height={17} /></View>}
      </View>
      <Text numberOfLines={1} className={cn('mt-1 text-[13.5px] leading-[1.15]', on && 'font-strong')}>{value}</Text>
    </Pressable>
  )
}

// All in one row, so with many wishes they get smaller
export function TinyHouses({ marks, width, most = 25 }: { marks: Mark[]; width: number; most?: number }) {
  const size = Math.max(11, Math.min(most, width / marks.length - 2))
  return (
    <View className="flex-row flex-wrap gap-0.5">
      {marks.map(({ id, icon, good }) => (
        <View key={id} className="items-center" style={{ width: size, height: size * 1.12 }}>
          <Drawing width={size} height={size * 1.12} xml={`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size * 1.12}" viewBox="0 0 25 28"><path d="M2 11L12.500 2L23 11V26H2z" ${line(good, 1.6, '2.6 2.2')} stroke-linejoin="round"/></svg>`} />
          <View className="absolute" style={{ top: size * 0.4 }}><Icon as={icon} strokeWidth={2.6} size={size * 0.56} className={good ? 'text-white' : 'text-soft'} /></View>
        </View>
      ))}
    </View>
  )
}
