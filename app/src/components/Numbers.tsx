// Everything we know about an area: each number next to the average, how prices changed, and the schools nearby
import { Link, router } from 'expo-router'
import Palette from 'lucide-react-native/icons/palette'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { useChoices } from '@/choices'
import { useShown } from '@/colours'
import { data, loadSchools, schools, type Level, type School } from '@/data'
import { cn } from '@/lib/utils'
import { below, column, metric, rank, step } from '@/search'
import { amount, counts, explain, TYPES } from '@/words'
import { pageOf } from '@/wishes'
import { Groups } from './Groups'
import { Fold, useOpen, useWide } from './parts'
import { Button } from './ui/button'
import { Icon } from './ui/icon'
import { Text } from './ui/text'

type Place = { level: Level; area: number }

export function Numbers({ level, area }: Place) {
  return (
    <View>
      <Text variant="head" className="text-[18px]">Everything about {data[level].name[area]}</Text>
      <Text variant="soft" className="mb-3">Green numbers are among the best quarter of all areas, orange ones among the worst.</Text>
      <Groups of={({ years }) => !years} first={(group) => (group === 'prices' ? <Changes level={level} area={area} /> : group === 'schools' && level === 'wards' ? <><Schools area={area} phase="primary" /><Schools area={area} phase="secondary" /></> : null)}>
        {(id) => <Line id={id} level={level} area={area} />}
      </Groups>
    </View>
  )
}

// One number. It opens to what it means, where it comes from and what you can do with it.
function Line({ id, level, area }: Place & { id: string }) {
  const choices = useChoices(), wide = useWide(), { name, unit, gaps, filter, at_least, bedrooms } = metric(id), { values, from_borough, id: ids } = data[level], list = column(id, choices), number = values[list][area]
  const say = (v: number | null) => amount(id, v)[unit === 'pounds' || unit === 'energy' ? 1 : 0]
  const about = [unit !== 'energy' && counts(id, step(id, choices)), `average ${say(below(list, 0.5))}`, from_borough?.[list]?.includes(ids[area]) && 'for the whole borough'].filter(Boolean).join(', ')
  return (
    <Fold name={name} value={number == null ? '?' : say(number)} about={number == null ? gaps : about[0].toUpperCase() + about.slice(1)} rank={rank(id, list, number) ?? 'none'}>
      {(at_least ?? bedrooms) && <Text variant="soft">{(at_least ?? bedrooms)!.map((n) => `${at_least ? `${n} or more` : `${n} bedroom${n > 1 ? 's' : ''}`}: ${say(values[`${id}_${n}`][area])}`).join(', ')}</Text>}
      <Text variant="soft">{explain(id)}</Text>
      <View className="flex-row gap-2">
        {filter !== false && <Button size="pill" variant="mint" onPress={() => router.push(pageOf(id))}><Text>{id in choices.wishes ? 'Change your wish' : 'Make it a wish'}</Text></Button>}
        <Button size="pill" variant="mint" onPress={() => { useShown.setState({ id }); if (!wide) router.push('/map') }}><Icon as={Palette} /><Text>On the map</Text></Button>
      </View>
    </Fold>
  )
}

// Flats can get cheaper while houses get dearer, so each type has its own line.
function Changes({ level, area }: Place) {
  const { years } = data.catalogue.search.change, { values } = data[level]
  return (
    <View className="mb-1.5 gap-1.5">
      <View className="flex-row"><Text variant="soft" className="flex-1">Change over</Text>{years!.map((n) => <Text key={n} variant="soft" className="w-[46px] text-right">{n === 1 ? '1 year' : n}</Text>)}</View>
      {Object.entries(TYPES).map(([type, name]) => (
        <View key={type} className="flex-row">
          <Text className="flex-1 text-[16px] leading-[1.2]">{name}</Text>
          {years!.map((n) => { const change = values[`price_change_${type}_${n}`][area]!; return <Text key={n} className={cn('w-[46px] text-right font-strong text-[15px] leading-[1.25]', change < 0 && 'text-warn')}>{amount('change', change)[0]}</Text> })}
        </View>
      ))}
      <Text variant="soft">{explain('change', 'The official index of the borough for each type, adjusted with homes in the ward that were sold more than once')}</Text>
    </View>
  )
}

const GRADES = ['No grade', 'Poor', 'Needs work', 'Good', 'Outstanding'], FIRST = 5
const PHASES = {
  primary: ['Primary schools within 1 km', 'The number is the share of pupils who reach the expected level at age 11', '%'],
  secondary: ['Secondary schools within 3 km', 'The number is for the results at age 16, GCSE points in 8 subjects', ' points'],
}

function Schools({ area, phase }: { area: number; phase: keyof typeof PHASES }) {
  const [list, setList] = useState(schools), [title, about, unit] = PHASES[phase], [all, showAll] = useOpen(title)
  useEffect(() => { loadSchools().then(setList) }, [])
  const such = list?.filter((school) => school.phase === phase) ?? [], score = ({ result }: School) => Math.round(result! * (phase === 'primary' ? 100 : 1))
  const near = such.filter((school) => area in school.near).sort((a, b) => (b.ofsted ?? 0) - (a.ofsted ?? 0) || (b.result ?? 0) - (a.result ?? 0)), known = such.filter(({ result }) => result != null).map(score).sort((a, b) => a - b)
  return (
    <View className="mb-1.5">
      <Text className="font-strong text-[16px] leading-[1.25]">{title}</Text>
      <Text variant="soft" className="mb-1">{!list ? 'Looking for schools …' : near.length ? `${about}. The average school has ${known[known.length >> 1]}${unit}.` : 'None that is close to many homes here.'}</Text>
      {near.slice(0, all ? undefined : FIRST).map((school) => (
        <Link key={school.urn} href={`https://reports.ofsted.gov.uk/provider/ELS/${school.urn}`} target="_blank" asChild>
          <Pressable role="link" className="min-h-11 flex-row items-center justify-between gap-3 border-t border-line py-1.5">
            <View className="shrink">
              <Text className="text-[16px] leading-[1.2] underline decoration-line">{school.name}</Text>
              <Text variant="soft">{[school.selective && 'Grammar school', school.result == null ? 'no results' : `${score(school)}${unit}`, `near ${school.near[area]} of 100 homes`].filter(Boolean).join(', ')}</Text>
            </View>
            <Text className={cn('rounded-lg px-1.5 py-0.5 font-strong text-[15px] leading-[1.25]', school.ofsted === 4 && 'bg-mint text-brand', school.ofsted && school.ofsted < 3 && 'bg-warn-pale text-warn', !school.ofsted && 'font-body text-soft')}>{GRADES[school.ofsted ?? 0]}</Text>
          </Pressable>
        </Link>
      ))}
      {near.length > FIRST && !all && <Button size="pill" variant="mint" className="mt-1 self-start" onPress={showAll}><Text>Show all {near.length}</Text></Button>}
    </View>
  )
}
