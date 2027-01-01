// The search: what homes like yours cost in every area, and which of your wishes each area misses.
// docs/architecture.md explains the numbers. All of it runs on the device.
import { data, minutes, type Changes, type Level, type Metric } from './data.ts'

// Where you travel from in the evening, how long that may take, and how often you would change. Without "changes" any way counts.
export type Place = { station: string; minutes: number; changes?: Changes }

// What you chose. An empty list and a 0 mean "any".
export type Choices = {
  types: string[] // the last one that you tapped comes last
  ages: string[]
  bedrooms: number
  size: number // m²
  price: number // the highest typical price
  places: Place[]
  years: number // for the price trend
  wishes: Record<string, string> // a filter of the catalogue, and which of its options
  musts: string[]
  level: Level
}

export type Option = { key: string; name: string; low?: number; high?: number }
export type Wish = { id: string; column: string; low?: number; high?: number; must: boolean }

export const MIN_SOLD = 20 // with fewer sales in five years, a price would say nothing
export const ANY_DISTANCE = 999 // minutes. 0 means that you haven't said yet

const total = (list: number[]) => list.reduce((sum, n) => sum + (n ?? 0), 0)

// ---- The filters ----

export const metric = (id: string): Metric =>
  id.startsWith('to_') ? data.catalogue.search.minutes : (data.catalogue.search[id] ?? data.catalogue.metrics[id])

// The number that this share of all wards stays below. "Average" is the middle ward, also for boroughs.
export function below(column: string, share: number) {
  const list = data.wards.values[column].filter((value) => value != null).sort((a, b) => a - b)
  return list[Math.floor(list.length * share)]
}

const pounds = (n: number) => `£${n.toLocaleString('en-GB')}`

// What you can choose for a filter, and the limit behind each choice.
export function options(id: string): Option[] {
  const { at_least, up_to, few = 20, many, none = 5, unit, good } = metric(id)
  if (id === 'change') return [{ key: 'up', name: 'Not falling', low: 0 }]
  if (id === 'sold') return [10, 25, 50].map((n) => ({ key: `${n}`, name: `${n} or more`, low: n }))
  if (at_least) return at_least.map((n) => ({ key: `${n}`, name: `${n} or more`, low: 50 }))
  if (up_to) return up_to.map((n) => ({ key: `${n}`, name: `Up to ${pounds(n)}`, high: n }))
  if (many) return [{ key: 'few', name: 'Few', high: few }, { key: 'many', name: 'Many', low: many }]
  if (unit === 'homes' && good === 'high') return [{ key: 'most', name: 'Most homes', low: 50 }, { key: 'all', name: 'Nearly all homes', low: 80 }]
  if (unit === 'homes') return [{ key: 'few', name: 'Few homes', high: few }, { key: 'none', name: 'Hardly any', high: none }]
  const high = [{ key: 'above', name: 'Above average', low: below(id, 0.5) }, { key: 'top', name: 'Top 25%', low: below(id, 0.75) }]
  const low = [{ key: 'below', name: 'Below average', high: below(id, 0.5) }, { key: 'lowest', name: 'Lowest 25%', high: below(id, 0.25) }]
  if (good === 'low') return unit === 'change' ? [{ key: 'down', name: 'Not rising', high: 0 }, ...low] : low
  return good === 'high' ? high : [...high, ...low] // a neutral fact: both directions are fine
}

// Some numbers have several lists: one for each "at least", for each number of bedrooms, or for so many years.
export function step(id: string, { bedrooms, wishes, years }: Choices, key = wishes[id]) {
  const { at_least, bedrooms: sizes, years: since } = metric(id)
  return at_least ? (at_least.find((n) => `${n}` === key) ?? at_least[0]) : sizes ? Math.min(bedrooms || 2, sizes.at(-1)!) : since && years
}
export function column(id: string, choices: Choices, key?: string) {
  const place = placeOf(id, choices)
  return place ? columnOf(place) : id in data.catalogue.metrics ? [id, step(id, choices, key)].filter(Boolean).join('_') : id
}

// The minutes from a place have the id "to_<station>", and the list of the direct ways is called "to_<station>/direct".
const columnOf = ({ station, changes }: Place) => [`to_${station}`, changes].filter(Boolean).join('/')
export const placeOf = (id: string, { places }: Choices) => places.find(({ station }) => id === `to_${station}`)
export const wayHome = ({ station, changes }: Place, level: Level) => (changes ? minutes[station][changes] : minutes[station])[level]

// Is this one of the best or the worst quarter of all wards? Only where more is better or worse.
export function rank(id: string, column: string, number: number | null) {
  const { good } = metric(id)
  if (!good || number == null) return
  return number > below(column, 0.75) ? (good === 'high' ? 'best' : 'worst') : number < below(column, 0.25) ? (good === 'low' ? 'best' : 'worst') : undefined
}

// A plain fact, such as where people were born: more isn't better or worse, so you choose from where to where.
export const isFact = (id: string) => { const fact = data.catalogue.metrics[id]; return !!fact && !fact.good && !fact.many }

// Every number on a scale has a slider. Its steps are easy to read, and where more is better or worse, a few extreme wards
// don't stretch it: they are beyond the end that means "any".
export function scale(id: string) {
  const { good } = metric(id), list = data.wards.values[id].filter((value) => value != null).sort((a, b) => a - b), at = (share: number) => list[Math.floor((list.length - 1) * share)]
  const low = at(good === 'high' ? 0.03 : 0), high = at(good === 'low' ? 0.97 : 1), step = high - low <= 20 ? 0.5 : 10 ** Math.max(0, Math.ceil(Math.log10((high - low) / 200)))
  return { min: Math.floor(low / step) * step, max: Math.ceil(high / step) * step, step, average: below(id, 0.5) }
}
// Your own limits are kept as "10..35", or as "10.." and "..35" if there is only one.
function range(key: string) {
  const [low, high] = key.split('..').map((end) => (end ? +end : undefined))
  return { low, high }
}

export function wish(id: string, key: string, choices: Choices): Wish {
  const { low, high } = key.includes('..') ? range(key) : (options(id).find((option) => option.key === key) ?? { low: undefined, high: undefined })
  return { id, column: column(id, choices, key), low, high, must: choices.musts.includes(id) }
}

// Everything you chose that an area can miss. The home itself is not here: it decides which homes count.
export function wishes(choices: Choices): Wish[] {
  const { price, places, musts } = choices
  return [
    ...(price ? [{ id: 'price', column: 'price', high: price, must: musts.includes('price') }] : []),
    ...places.map((place) => ({ id: `to_${place.station}`, column: columnOf(place), high: place.minutes < ANY_DISTANCE ? place.minutes || undefined : undefined, must: musts.includes('way') }))
      .filter(({ column, high }) => high || column.includes('/')),
    ...Object.entries(choices.wishes).map(([id, key]) => wish(id, key, choices)),
  ]
}

// ---- Your home: what such homes cost in each area, and how their price changed ----

// The list of sold homes is sorted by ward, so we only need to know where each ward starts.
let starts: number[] = []
let wardsIn: Record<Level, number[][]>
function prepare() {
  if (starts.length) return
  data.homes.ward.forEach((ward, row) => { starts[ward] ??= row })
  const all = data.wards.id.map((_, i) => i)
  wardsIn = { wards: all.map((i) => [i]), boroughs: data.boroughs.name.map((name) => all.filter((i) => data.wards.borough[i] === name)) }
}

// The rows with homes like yours in one area. The size comes later, because the price for a size also needs smaller homes.
export function soldIn(level: Level, area: number, { types, ages, bedrooms }: Pick<Choices, 'types' | 'ages' | 'bedrooms'>) {
  prepare()
  const { homes, catalogue } = data, rows: number[] = []
  const type = homes.types.map((name) => !types.length || types.includes(name)), age = homes.ages.map((name) => !ages.length || ages.includes(name))
  const rooms = bedrooms ? catalogue.search.bedrooms.rooms![bedrooms] : 0
  for (const ward of wardsIn[level][area])
    for (let row = starts[ward]; homes.ward[row] === ward; row++)
      if (type[homes.type[row]] && (!ages.length || age[homes.age[row]]) && homes.rooms[row] >= rooms) rows.push(row)
  return rows
}
export const bigEnough = (rows: number[], m2: number) => (m2 ? rows.filter((row) => data.homes.size[row] * data.homes.size_step >= m2) : rows)

// How many of these homes there are for each step of a list, such as the price.
export function count(rows: number[], steps: number[]) {
  const counts: number[] = []
  for (const row of rows) counts[steps[row]] = (counts[steps[row]] ?? 0) + data.homes.n[row]
  return counts
}

// Half of the homes cost less, half cost more.
function typicalPrice(rows: number[]) {
  const { price, price_step } = data.homes, counts = count(rows, price), half = total(counts) / 2
  if (half < MIN_SOLD / 2) return null
  let below = 0, step = 0
  while (below + (counts[step] ?? 0) < half) below += counts[step++] ?? 0
  return Math.min(2e6, Math.round(((step + (half - below) / counts[step]) * price_step) / 5000) * 5000)
}

// What a home of a certain size costs: we take the 50 sales that are closest in size and scale them to it.
function priceForSize(rows: number[], m2: number) {
  const { price, price_step, size, size_step, n } = data.homes, sold: number[][] = Array.from({ length: 31 }, () => []), near: number[] = []
  for (const row of rows)
    for (let k = 0; k < n[row]; k++) sold[size[row]].push(price[row] * price_step < 2e6 ? (price[row] + 0.5) * price_step : Infinity)
  const bigger = sold.map((_, at) => total(sold.slice(at).map((prices) => prices.length)))
  if (bigger[m2 / size_step] < MIN_SOLD) return null
  const smallest = Math.max(1, sold.findIndex((_, at) => bigger[at + 1] <= bigger[0] * 0.95)), wanted = Math.max(m2 / size_step, smallest)
  for (let d = 0; near.length < 50 && d < 31; d++)
    for (const at of [wanted + d, wanted - 1 - d]) for (const one of sold[at] ?? []) near.push((one * wanted) / (at + 0.5))
  return Math.min(2e6, Math.round(Float64Array.from(near).sort()[near.length >> 1] / 5000) * 5000)
}

// What a home for sale usually costs there. Our sizes go in steps of 10 m², so we look between two of them. Without a size, it counts
// as a small home with so many bedrooms, and without a type, we can't say.
export function usualFor(level: Level, area: number, { type, m2, bedrooms }: { type: string; m2: number | null; bedrooms: number | null }) {
  const size = m2 ?? 10 + 20 * (bedrooms ?? 0), step = Math.floor(size / 10) * 10, types = data.homes.types.filter((one) => one === type || (type === 'house' && one !== 'flat'))
  const rows = types.length ? soldIn(level, area, { types, ages: [], bedrooms: 0 }) : [], low = priceForSize(rows, step), high = priceForSize(rows, step + 10) ?? low
  return low && high! < 2e6 ? low + ((high! - low) * (size - step)) / 10 : null
}

// For every area: the typical price of homes like yours, its change, how many are sold per year, and what most of them look like.
export type Market = { price: (number | null)[]; change: (number | null)[]; sold: number[]; look: string[] }
const known = new Map<string, Market>() // the last answers, because most choices don't change them

export function market(choices: Choices): Market {
  const { types, ages, bedrooms, size, years, level } = choices, { homes } = data
  const key = JSON.stringify([[...types].sort(), [...ages].sort(), bedrooms, size, years, level])
  if (known.size > 30) known.clear()
  if (!known.has(key)) {
    const { id, values } = data[level], answer: Market = { price: [], change: [], sold: [], look: [] }
    id.forEach((_, area) => {
      const rows = soldIn(level, area, choices), such = bigEnough(rows, size), perType = count(such, homes.type), sold = total(perType)
      answer.price.push(size ? priceForSize(rows, size) : typicalPrice(rows))
      // With several types, each counts as often as it was sold here.
      answer.change.push(sold < MIN_SOLD ? null
        : Math.round(perType.reduce((sum, n, type) => sum + n * values[`price_change_${homes.types[type]}_${years}`][area]!, 0) / sold))
      answer.sold.push(sold < 10 * homes.years ? sold / homes.years : Math.round(sold / homes.years))
      answer.look.push(mostly(such))
    })
    known.set(key, answer)
  }
  return known.get(key)!
}

// The most common type and age, such as "terraced_victorian". Homes without an estimated age don't count.
function mostly(rows: number[]) {
  const { types, ages, type, age, n } = data.homes, counts = new Map<number, number>()
  for (const row of rows) if (age[row] >= 0) counts.set(type[row] * 6 + age[row], (counts.get(type[row] * 6 + age[row]) ?? 0) + n[row])
  const [most] = [...counts].reduce((best, one) => (one[1] > best[1] || (one[1] === best[1] && one[0] < best[0]) ? one : best), [12, 0])
  return `${types[Math.floor(most / 6)]}_${ages[most % 6]}`
}

// ---- Which areas fit ----

export type Result = {
  wishes: Wish[]
  market: Market
  misses: (Wish[] | null)[] // for each area. null: hardly any homes like yours are sold there
  list: number[] // the areas with all must-haves, the best first
  all: number // how many areas miss nothing
  one: number // and how many have the must-haves, but miss one wish
  without: Record<string, number> // how many more there would be without this wish
}

// The number of an area for a wish, and whether that is enough
export function value({ column }: Wish, level: Level, { price, change, sold }: Market, area: number) {
  const [station, changes] = column.slice(3).split('/') as [string, Changes?]
  const numbers = column.startsWith('to_') ? wayHome({ station, minutes: 0, changes }, level) : ({ price, change, sold } as Record<string, (number | null)[]>)[column]
  return (numbers ?? data[level].values[column])[area]
}
export const fits = ({ low = -Infinity, high = Infinity }: Wish, number: number | null) => number != null && number >= low && number <= high

const answers = new Map<string, Result>()

export function search(choices: Choices): Result {
  const key = JSON.stringify(choices)
  if (answers.size > 200) answers.clear()
  if (!answers.has(key)) answers.set(key, find(choices))
  return answers.get(key)!
}

function find(choices: Choices): Result {
  const list = wishes(choices), homes = market(choices), without = Object.fromEntries(list.map(({ id }) => [id, 0]))
  const misses = homes.price.map((price, area) => price == null ? null : list.filter((wish) => !fits(wish, value(wish, choices.level, homes, area))))
  const areas = misses.flatMap((missed, area) => (missed && !missed.some(({ must }) => must) ? [area] : []))
  for (const missed of misses) if (missed?.length === 1) without[missed[0].id]++
  // The shortest way home first. Areas without a direct one come after all others, if you asked for that.
  const [from] = choices.places, way = wayHome(from, choices.level), far = (area: number) => way[area] ?? 200 + (minutes[from.station][choices.level][area] ?? 999)
  return {
    wishes: list, market: homes, misses, without,
    list: areas.sort((a, b) => misses[a]!.length - misses[b]!.length || far(a) - far(b) || homes.price[a]! - homes.price[b]!),
    all: areas.filter((area) => !misses[area]!.length).length,
    one: areas.filter((area) => misses[area]!.length === 1).length,
  }
}
