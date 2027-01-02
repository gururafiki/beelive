// Homes on sale now in a ward, next to what such homes usually sell for. Only on your own computer, where "uv run beelive homes"
// asks GetMovely for you. The public app leaves this out and has links to the portals instead.
import { Link } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { data } from '@/data'
import { cn } from '@/lib/utils'
import { usualFor, type Choices } from '@/search'
import { homeWords, pounds } from '@/words'
import { NEW_TAB } from './parts'
import { Button } from './ui/button'
import { Text } from './ui/text'

type Home = { price: number | null; bedrooms: number | null; type: string; words: string; m2: number | null; address: string; listed: string | null; url: string; sure: boolean }
type Answer = { homes?: Home[]; lost: number; complete: boolean; url: string; credits: string[]; problem?: string }

const FIRST = 5

// The list keeps its "room" while it loads. So if you were reading it, you are at the start of the next one.
export function ForSale({ area, choices, room }: { area: number; choices: Choices; room: number }) {
  const { types, bedrooms, price, size, ages } = choices, [answer, setAnswer] = useState<Answer | 'off'>(), [all, setAll] = useState(false), [tries, setTries] = useState(0)
  const query = `${new URLSearchParams([['ward', data.wards.id[area]], ...types.map((type) => ['type', type]), ...(bedrooms ? [['bedrooms', `${bedrooms}`]] : []), ...(price ? [['price_to', `${price}`]] : [])])}`
  useEffect(() => {
    let gone = false
    setAnswer(undefined); setAll(false)
    fetch(`http://localhost:8000/homes?${query}`).then((found) => (found.ok || found.status === 502 ? found.json() : 'off'), () => 'off').then((found) => { if (!gone) setAnswer(found) })
    return () => { gone = true }
  }, [query, tries])

  if (!answer) return <View style={{ minHeight: room }}><Text variant="soft">Looking for homes …</Text></View>
  if (answer === 'off' || !answer.homes) return (
    <View className="gap-2">
      <Text variant="soft">{answer === 'off' ? 'To see homes for sale here, run “uv run beelive homes” in the folder of the project.' : `GetMovely, our source for homes, ${answer.problem}.`}</Text>
      <Button size="pill" variant="mint" className="self-start" onPress={() => setTries(tries + 1)}><Text>Try again</Text></Button>
    </View>
  )
  const { lost, complete, url, credits } = answer
  const homes = answer.homes.filter(({ m2 }) => !size || !m2 || m2 >= size).map((home) => ({ ...home, usual: usualFor('wards', area, home) })).map((home) => ({ ...home, odd: !!home.price && !!home.usual && home.price < (home.usual * 2) / 3 }))
    .sort((a, b) => (size ? Number(!a.m2) - Number(!b.m2) : 0)), fair = homes.flatMap(({ price, odd }) => (price && !odd ? [price] : [])), unsized = homes.filter(({ m2 }) => !m2).length
  const notes = [
    size > 0 && unsized > 0 && `${unsized} of them don’t give their size.`, ages.length > 0 && 'Adverts don’t say when a home was built.', lost > 0 && `${lost} more nearby do${lost > 1 ? '' : 'es'}n’t say on which street.`,
    !complete && 'There are more adverts than we read at once. Choose a type, bedrooms or a price to see all that fit.', 'GetMovely misses about 1 in 4 homes, so also look at the portals.',
  ].filter(Boolean)
  return (
    <View>
      <Text variant="head">{complete || !homes.length ? '' : 'At least '}{homes.length || 'No'} home{homes.length === 1 ? '' : 's'} for sale now{complete && fair.length > 0 && `, from ${pounds(Math.min(...fair))}`}</Text>
      <Text variant="soft" className="mb-1">{homeWords({ ...choices, ages: [] }).name}{price > 0 && `, up to ${pounds(price)}`}</Text>
      {homes.slice(0, all ? undefined : FIRST).map((home) => <Advert key={home.url} {...home} />)}
      {homes.length > FIRST && !all && <Button size="pill" variant="mint" className="my-1 self-start" onPress={() => setAll(true)}><Text>Show all {homes.length}</Text></Button>}
      <Text variant="soft" className="mt-1.5">{notes.join(' ')} {credits.join(' ')} Found with <Link href={url as `https://${string}`} {...NEW_TAB} className="underline">GetMovely</Link>.</Text>
    </View>
  )
}

function Advert({ price, bedrooms, words, m2, address, listed, url, sure, usual, odd }: Home & { usual: number | null; odd: boolean }) {
  const days = listed ? Math.floor((Date.now() - Date.parse(listed)) / 864e5) : undefined, more = price && usual && m2 ? price - usual : undefined, same = more != null && Math.abs(more) <= usual! / 10
  const verdict = odd ? 'Far below usual, maybe only a share or an auction' : more == null ? '' : same ? 'Usual price for this size' : `${pounds(Math.round(Math.abs(more) / 5000) * 5000)} ${more > 0 ? 'more' : 'less'} than usual for this size`
  return (
    <Link href={url as `https://${string}`} {...NEW_TAB} asChild>
      <Pressable role="link" className="gap-0.5 border-t border-line py-2">
        <View className="flex-row items-baseline justify-between gap-3">
          <Text className="font-strong leading-[1.25]">{price ? pounds(price) : 'Price on request'}</Text>
          <Text className="shrink text-right text-[15px] leading-[1.25]">{[bedrooms && `${bedrooms} bed`, words].filter(Boolean).join(' ')}{m2 ? `, ${m2} m²` : ''}</Text>
        </View>
        {!!verdict && <Text className={cn('self-start rounded-lg py-0.5 font-strong text-[14px] leading-[1.25]', !same && 'px-1.5', more! > 0 || odd ? !same && 'bg-warn-pale text-warn' : !same && 'bg-mint text-brand')}>{verdict}</Text>}
        <Text variant="soft">{[address, days != null && (days < 1 ? 'new today' : `${days} day${days > 1 ? 's' : ''} on sale`), !sure && 'maybe in the next ward'].filter(Boolean).join(', ')}</Text>
      </Pressable>
    </Link>
  )
}
