// Everything the app says about your choices and about an area.
import type { LucideIcon } from 'lucide-react-native'
import { data, minutes, station, type Changes, type Level } from './data'
import { fits, isFact, metric, options, placeOf, scale, value, wayHome, wish, type Choices, type Result, type Wish } from './search'
import { DRAWN, iconOf, nameOf } from './wishes'

export const TYPES: Record<string, string> = { detached: 'Detached', semi: 'Semi', terraced: 'Terraced', flat: 'Flat' }
export const AGES: Record<string, [name: string, more: string]> = {
  victorian: ['Victorian', '+ Georgian'], edwardian: ['Edwardian', 'to 1918'], '1920s': ['1920s', 'and 30s'],
  '1950s': ['1950s', 'to 70s'], '1980s': ['1980s', 'and 90s'], newer: ['Newer', 'from 2003'],
}
const HOMES: Record<string, string> = { detached: 'detached houses', semi: 'semis', terraced: 'terraces', flat: 'flats' }
const MOST = 2e6 // the highest price we know. Dearer homes count as "or more"

export const count = (n: number) => n.toLocaleString('en-GB')
export const pounds = (n: number) => (n >= MOST ? '£2m or more' : `£${count(n)}`)
export const short = (n: number) => (n >= MOST ? '£2m+' : n >= 1e6 ? `£${(n / 1e6).toFixed(n % 1e5 ? 2 : 1)}m` : `£${Math.round(n / 1000)}k`)
export const squareFeet = (m2: number) => `${count(Math.round(m2 * 1.0764) * 10)} sq ft`
export const unit = (n: number, level: Level) => (level === 'wards' ? 'area' : 'borough') + (n === 1 ? '' : 's')
export const areas = (n: number, level: Level) => `${count(n)} ${unit(n, level)}`
export const haveAll = (n: number, level: Level) => `${unit(n, level)} ${n === 1 ? 'has' : 'have'} it all`
// The line below the number of areas
export const whichOnes = ({ all, wishes }: Result, level: Level) =>
  wishes.some(({ id }) => id !== 'price') ? haveAll(all, level) : `${unit(all, level)} ${wishes.length ? 'at this price' : 'to choose from'}`
export const years = (n: number) => (n === 1 ? 'a year' : `${n} years`)
const NAMES = /^(Asian|Black|Buddhist|Christian|Edwardian|Georgian|Hindu|Jewish|Muslim|Sikh|Tube|White)\b/ // these keep their capital letter
export const lower = (text: string) => (NAMES.test(text) ? text : text[0].toLowerCase() + text.slice(1))
const upper = (text: string) => text[0].toUpperCase() + text.slice(1)
const list = (words: string[]) => words.join(', ').replace(/, ([^,]+)$/, ' or $1')

// ---- Your choices ----

export const stationOf = (id: string) => station(id.replace('to_', ''))?.name ?? ''

// "House with 3+ bedrooms" and "Detached or semi, Victorian, 90+ m²"
export function homeWords({ types, ages, bedrooms, size }: Choices) {
  const kind = !types.length || (types.includes('flat') && types.length > 1) ? 'Home' : types[0] === 'flat' ? 'Flat' : 'House'
  const names = Object.keys(TYPES).filter((type) => types.includes(type)).map((type) => lower(TYPES[type]))
  const periods = Object.keys(AGES).filter((age) => ages.includes(age)).map((age) => AGES[age][0])
  const details = [names.length % 4 ? list(names) : 'any kind', periods.length % 6 && list(periods), size && `${size}+ m²`].filter(Boolean).join(', ')
  return { name: kind + (bedrooms ? ` with ${bedrooms}+ bedrooms` : ''), details: upper(details) }
}

// Facts are always named with their limits, all others only if you set your own with the slider.
const isOwn = (id: string, option?: string) => isFact(id) || !!option?.includes('..')

// How often you would change trains or buses, and what an area has that doesn't offer that
export const WAYS: Record<Changes, [asked: string, missing: string]> = { one_change: ['at most 1 change', 'more than 1 change'], direct: ['direct', 'not direct'] }

// A wish with what you asked for: "Up to £700,000", "45 min from Kings Cross", "Park nearby", "Born in Africa: 5% to 12%"
export function wishName(wish: Wish, choices: Choices) {
  const { id, low, high } = wish, { changes } = placeOf(id, choices) ?? {}
  if (id === 'price') return `Up to ${pounds(high!)}`
  if (id.startsWith('to_')) return `${high ? `${high} min from` : 'From'} ${stationOf(id)}${changes ? `, ${WAYS[changes][0]}` : ''}`
  if (id === 'sold') return `${low}+ homes sold a year`
  return nameOf(id) + (isOwn(id, choices.wishes[id]) ? `: ${between(wish)}` : '')
}
// The same inside a sentence: "Without the price limit: 26 areas"
export const inSentence = ({ id, column, high }: Wish) =>
  id === 'price' ? 'the price limit' : column.includes('/') ? 'the way home' : id.startsWith('to_') ? `the ${high} minutes` : lower(nameOf(id))
export function optionName(id: string, choices: Choices) {
  const option = choices.wishes[id]
  if (id === 'change') return `over ${years(choices.years)}`
  return isOwn(id, option) ? between(wish(id, option, choices)) : (options(id).find(({ key }) => key === option)?.name ?? '')
}

// ---- The numbers of an area: short for a label, and longer for a sentence ----

const whole = (v: number) => (Math.abs(v) < 10 ? v : Math.round(v)) // small numbers keep their decimals
const UNITS: Record<string, (v: number, word?: string) => [short: string, long: string]> = {
  homes: (v) => [`${v}%`, `${v} of 100 homes`], percent: (v) => [`${v}%`, `${v}%`], score: (v) => [`${v}`, `${v} of 100 points`],
  better_than: (v, word) => [`${v}%`, `${word} than ${v}% of England`], number: (v, word) => [count(v), `${count(v)} ${word}`],
  per_year: (v) => [`${count(v)} a year`, `${count(v)} a year`], per_1000: (v) => [`${v}`, `${v} a year per 1,000 residents`], points: (v) => [`${v}`, `${v} points`],
  energy: (v) => { const letter = 'ABCDEFG'[[92, 81, 69, 55, 39, 21].filter((from) => v < from).length]; return [letter, `${letter} (${v} of 100)`] },
  change: (v) => [`${v > 0 ? '+' : ''}${v}%`, `${v > 0 ? '+' : ''}${v}%`], extra: (v) => [`+${v}%`, `+${v}%`], rise: (v) => [`${v > 0 ? '+' : ''}${v}`, `${v > 0 ? '+' : ''}${v} points`],
  minutes: (v) => [`${v} min`, `${v} minutes`], pounds: (v) => [short(v), pounds(v)], pounds_per_year: (v) => [pounds(v), `${pounds(v)} a year`], pounds_per_month: (v) => [pounds(v), `${pounds(v)} a month`],
  pounds_per_m2: (v) => [pounds(v), `${pounds(v)} per m²`],
}
export function amount(id: string, v: number | null) {
  const { unit, word, gaps } = metric(id)
  return v == null ? (id.startsWith('to_') ? ['far', 'a long way'] : ['?', gaps ?? 'no number']) : UNITS[unit](whole(v), word)
}

// What a number counts: "Share of homes with 5 or more", "Per 1,000 residents a year". With % or £ most are clear without.
const COUNTS: Record<string, string> = {
  homes: 'Share of homes', score: 'Out of 100', energy: 'Points out of 100', points: 'Points', per_1000: 'Per 1,000 residents a year', minutes: 'Minutes',
  pounds_per_year: 'A year', pounds_per_month: 'A month', extra: 'More than today', rise: 'Points more than in 2011',
}
export function counts(id: string, step?: number) {
  const { unit, word, at_least, bedrooms, years: since } = metric(id)
  return at_least ? `Share of homes with ${step === 1 ? 'one' : step} or more` : bedrooms ? `${COUNTS[unit]} with ${step} bedroom${step === 1 ? '' : 's'}` : since ? `In ${years(step!)}`
    : unit === 'better_than' ? `${upper(word!)} than this share of England` : unit === 'number' ? upper(word!) : (COUNTS[unit] ?? '')
}

// The name of a number. A wish can have another one: "Crime" and "Little crime"
export const numberName = (id: string) => (id.startsWith('to_') ? `Way home from ${stationOf(id)}` : metric(id).name)

// What a number means, and where it comes from
export function explain(id: string, about = metric(id).about ?? (isFact(id) ? `Share of all ${metric(id).group === 'homes' ? 'homes' : 'residents'}` : '')) {
  const { name, date } = data.catalogue.sources[metric(id).source]
  return `${about.replace(/([^.])$/, '$1.')} ${name}, ${date}.`.trim()
}

// Your limits: "at least 69%", "at most 120", "5% to 12%". A letter for energy covers several steps of the slider, so its number comes along.
export function between({ id, low, high }: Wish) {
  const [from, to] = [low, high].map((v) => v != null && amount(id, v)[metric(id).unit === 'energy' ? 1 : 0])
  return from && to ? `${from} to ${to}` : from ? `at least ${from}` : `at most ${to}`
}

// What an area has of a wish, in short for a label and in a sentence
export type Mark = { id: string; icon: LucideIcon; name: string; number: number | null; value: string; good: boolean; must: boolean; title: string; text: string; share?: number }

function mark(wish: Wish, choices: Choices, v: number | null, area: number): Mark {
  const { id, low, high, must } = wish, { unit, at_least, good: better, gaps } = metric(id), good = fits(wish, v), [label, full] = amount(id, v), name = nameOf(id), drawn = DRAWN[id], asked = choices.wishes[id]
  const say = (title: string, text: string, value = label) => ({ id, icon: iconOf(id), name, number: v, value, good, must, title, text, share: unit === 'homes' && v != null ? v : undefined })

  if (id === 'price') return v == null ? say('Hardly any such homes', 'Fewer than 4 homes like yours are sold here in a year, so we can’t say what they cost.', '?')
    : say(!high ? 'The usual price' : good ? 'At your price' : 'Dearer than you want', `Homes like yours usually sell for ${pounds(v)} here.${high ? ` You said up to ${pounds(high)}.` : ''}`)
  if (id.startsWith('to_')) {
    const { changes } = placeOf(id, choices) ?? {}, fastest = minutes[id.slice(3)][choices.level][area], from = `from ${stationOf(id)} around 6 pm`
    if (v == null && changes && fastest) return say(changes === 'direct' ? 'You have to change' : 'More than one change', `The fastest way ${from} takes ${fastest} minutes, and it isn’t ${changes === 'direct' ? 'direct' : 'possible with only one change'}.`, `${fastest} min`)
    return say(good ? 'Close enough' : 'A longer way home', `${upper(full)} ${from}${changes ? `, ${WAYS[changes][0]}` : ''}.${high ? ` You said up to ${high}.` : ''}`)
  }
  if (id === 'sold') return say(good ? 'Enough homes come up' : 'Few homes come up', `${soldHere(v!)}${good ? '' : ` You wanted at least ${low}.`}`, `${Math.round(v!)} a year`)
  if (v == null) return say(`${name}: not known here`, `We have no number for this area.${gaps ? ` ${gaps}.` : ''}`)
  // Where people come from or how old they are is never good or bad, so here are just the numbers.
  if (isFact(id) && !drawn) return say(`${name}: ${full}`, `You chose ${between(wish)}. The average is ${amount(id, scale(id).average)[0]}.`)
  // A wish can miss on both sides: somebody may want few period homes. And with limits of your own, we don't say that it is a lot.
  const less = low != null && v < low, lots = drawn && !asked?.includes('..') && (better || low != null)
  const title = good ? (lots ? drawn.good : `${name}: as you want`)
    : drawn ? (better || less ? drawn.bad : `More ${lower(name)} than you want`) : `${name}: ${at_least ? 'fewer' : less ? 'lower' : 'higher'} than you want`
  if (id === 'change') return say(title, `Homes like yours ${v === 0 ? 'cost the same as' : `are ${Math.abs(v)}% ${v > 0 ? 'dearer' : 'cheaper'} than`} ${years(choices.years)} ago.`)
  const limit = less ? low : high, wanted = good || limit == null ? '' : amount(id, limit)[0] === label ? ` That’s just ${less ? 'under' : 'over'} what you wanted.`
    : ` You wanted ${low != null && high != null ? between(wish) : `at ${less ? 'least' : 'most'} ${unit === 'better_than' ? amount(id, limit)[0] : drawn ? whole(limit) : amount(id, limit)[1]}`}.`
  return say(title, drawn ? `${drawn.says.replace('%', `${whole(v)}`).replace('#', asked === '1' ? 'one' : `at least ${asked}`)}.${wanted}` : `${at_least ? `${asked} or more ${lower(name)}` : name}: ${full}.${wanted}`)
}

// A plain fact, which nobody asked for. The price is always worth a look.
export const fact = (id: string): Wish => ({ id, column: id, must: false })
export const withPrice = (wishes: Wish[]) => (wishes.some(({ id }) => id === 'price') ? wishes : [fact('price'), ...wishes])
export const marks = (choices: Choices, { wishes, market }: Result, area: number, list = wishes) => list.map((wish) => mark(wish, choices, value(wish, choices.level, market, area), area))

// How long you need from there, whether you asked for it or not
export const wayFrom = ({ level, places: [place] }: Choices, area: number) => amount(`to_${place.station}`, wayHome(place, level)[area] ?? minutes[place.station][level][area])[0]
export const soldHere = (n: number) => `About ${count(Math.round(n))} homes like yours are sold here in a year.`
export const mostly = (look: string) => { const [type, age] = look.split('_'); return `Mostly ${age === 'newer' ? 'newer' : AGES[age][0]} ${HOMES[type]}` }
export const missing = (marks: Mark[]) => { const lost = marks.filter(({ good }) => !good); return !lost.length ? 'Has it all' : lost.length === 1 ? lost[0].title : `${lost.length} wishes missing` }
