// The questions about your home. The computer shows them next to the map, the phone on a screen of their own.
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { choose, setWish, toggle, useChoices } from '@/choices'
import { data } from '@/data'
import { cn } from '@/lib/utils'
import { market } from '@/search'
import { Drawing } from '@/street/Drawing'
import { homeIn } from '@/street/svg'
import { AGES, pounds, squareFeet, TYPES, years as ago } from '@/words'
import { Bars, Chips, Fold, Tile } from './parts'
import { Slider } from './Slider'
import { Text } from './ui/text'

// From £200,000 in steps of £50,000. The last step is "any price".
const PRICES = Array.from({ length: 27 }, (_, step) => 200_000 + step * 50_000), ANY = PRICES.length
const SIZES = [0, 70, 90, 110, 130, 150], SOLD = ['', '10', '25', '50']

export function Kinds({ height = 58 }: { height?: number }) {
  const { types, ages } = useChoices(), age = ages.at(-1) ?? 'victorian'
  return (
    <View className="flex-row gap-3">
      {Object.entries(TYPES).map(([type, name]) => {
        const on = types.includes(type), dim = types.length > 0 && !on
        return (
          <Tile key={type} name={name} on={on} centred height={height} sky={dim ? '#EDF3F1' : '#BFE3EC'} onPress={() => choose({ types: toggle(types, type) })}>
            <View className="absolute inset-x-0 bottom-0 h-[7px] bg-[#E9DFCF]" />
            <View className={cn('mb-1.5', dim && 'opacity-50')}><Drawing xml={homeIn(`${type}_${age}`, 80, height - 6)} width={80} height={height - 6} /></View>
          </Tile>
        )
      })}
    </View>
  )
}

export function Times({ height = 70 }: { height?: number }) {
  const { types, ages } = useChoices(), type = types.at(-1) ?? 'terraced'
  return (
    <View>
      <View className="h-6 flex-row items-center justify-between">
        <Text variant="head">Built</Text>
        <View className="flex-row gap-3">
          <Text className="text-[15.5px] text-soft">{!ages.length ? 'Any time' : ages.length === 1 ? AGES[ages[0]].join(' ') : `${ages.length} periods`}</Text>
          {ages.length > 0 && <Pressable role="button" hitSlop={12} onPress={() => choose({ ages: [] })}><Text className="font-strong text-[15.5px] text-brand underline">Clear</Text></Pressable>}
        </View>
      </View>
      <View className="-mx-5 flex-row bg-gradient-to-b from-white via-[#E8F3EF] to-white px-2 pt-1">
        {Object.entries(AGES).map(([age, [name, more]]) => {
          const on = ages.includes(age)
          return (
            <Pressable key={age} role="button" aria-pressed={on} onPress={() => choose({ ages: toggle(ages, age) })} className="flex-1 items-center">
              <View className={cn('transition-opacity', ages.length > 0 && !on && 'opacity-30')}><Drawing xml={homeIn(`${type}_${age}`, 58, height, true)} width={58} height={height} /></View>
              <View className="h-[3px] self-stretch bg-ink" />
              <View className={cn('mt-1 items-center self-stretch rounded-[10px] py-1 transition-colors', on && 'bg-brand')}>
                <Text numberOfLines={1} className={cn('-mx-1 font-strong text-[10px] leading-[1.15] min-[360px]:text-[12.5px]', on && 'text-white')}>{name}</Text>
                <Text numberOfLines={1} className={cn('-mx-1 text-[10px] leading-[1.15] text-soft min-[360px]:text-[12px]', on && 'text-[#ddf0e8]')}>{more}</Text>
              </View>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

export function Bedrooms() {
  const { bedrooms } = useChoices()
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text variant="head">Bedrooms</Text>
      <Chips className="w-[259px]" options={[0, 2, 3, 4, 5].map((n) => ({ key: n, name: n ? `${n}+` : 'Any' }))} value={bedrooms} onChange={(n) => choose({ bedrooms: n })} />
    </View>
  )
}

export function Price() {
  const choices = useChoices(), { price } = choices, at = price ? PRICES.indexOf(price) : ANY, [asked, ask] = useState(false)
  const bars = Array<number>(ANY + 1).fill(0) // how many areas have each price
  for (const one of market(choices).price) if (one) bars[Math.max(0, Math.min(ANY, Math.ceil((one - PRICES[0]) / 50_000)))]++
  return (
    <View>
      <View className="h-8 flex-row items-center justify-between">
        <View className="flex-row items-center">
          <Text variant="head">Typical price</Text>
          <Pressable role="button" aria-label="What is the typical price?" aria-expanded={asked} onPress={() => ask(!asked)} className="-my-1.5 size-11 items-center justify-center">
            <View className="size-[21px] items-center justify-center rounded-full border-2 border-soft"><Text className="font-strong text-[13px] leading-none text-soft">?</Text></View>
          </Pressable>
        </View>
        <Text testID="price" variant="big">{price ? `up to ${pounds(price)}` : 'any price'}</Text>
      </View>
      {asked && <Text variant="body" className="mb-2 mt-0.5 overflow-hidden rounded-[14px] bg-mint px-3.5 py-2.5">Half of such homes sell for less there, half for more. The bars show how many areas have each price.</Text>}
      <Bars values={bars} height={44} fill={(step) => (step <= at ? 'bg-bar' : 'bg-pale')} />
      <View className="h-[5px] rounded-full bg-line">
        <View className="h-[5px] rounded-full bg-brand" style={{ width: `${(at / ANY) * 100}%` }} />
        <View className="absolute -inset-x-0.5 -top-5"><Slider value={at} max={ANY} label="Typical price, at most" text={price ? pounds(price) : 'any price'} onChange={(step) => choose({ price: PRICES[step] ?? 0 })} /></View>
      </View>
      <View className="mt-3.5 flex-row justify-between"><Text variant="soft">£200,000</Text><Text variant="soft">£1.5 million and more</Text></View>
    </View>
  )
}

export function Details() {
  const { size, years, wishes: { change, sold } } = useChoices()
  return (
    <View>
      <Fold name="Size" value={size ? `${size}+ m² · ${squareFeet(size)}` : 'Any'}>
        <Chips options={SIZES.map((m2) => ({ key: m2, name: m2 ? `${m2}+` : 'Any' }))} value={size} onChange={(m2) => choose({ size: m2 })} />
        <Text variant="soft">In square metres. The typical price is then the one for a home of this size.</Text>
      </Fold>
      <Fold name="Price trend" value={change ? `Not falling in ${ago(years)}` : 'Any'}>
        <Chips options={[{ key: 0, name: 'Any' }, ...data.catalogue.search.change.years!.map((n) => ({ key: n, name: n === 1 ? '1 year' : `${n}` }))]}
          value={change ? years : 0} onChange={(n) => { if (n) choose({ years: n }); setWish('change', n ? 'up' : undefined) }} />
        <Text variant="soft">Only homes of the kind you chose count. Flats can lose value while houses gain.</Text>
      </Fold>
      <Fold name="Homes sold a year" value={sold ? `${sold} or more` : 'Any'}>
        <Chips options={SOLD.map((n) => ({ key: n, name: n ? `${n}+` : 'Any' }))} value={sold ?? ''} onChange={(n) => setWish('sold', n || undefined)} />
        <Text variant="soft">How many homes like yours are sold in an area. Where there are few, you may wait long for the right one.</Text>
      </Fold>
    </View>
  )
}
