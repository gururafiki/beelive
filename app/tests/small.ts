// A made-up region with four wards in two boroughs, so that the tests don't change with the data of the month
import { load, loadStation } from '../src/data.ts'
import { KINGS_CROSS } from './example.ts'

// 40 homes of one kind sold in a ward: [ward, type, age, rooms, price in £25,000, size in 10 m²]
const SOLD = [
  [0, 1, 0, 5, 16, 9], [0, 1, 0, 5, 24, 13], // North: terraced, half of them small for £400,000 and half big for £600,000
  [1, 1, 1, 5, 20, 9], [1, 3, 5, 3, 12, 5], // East: terraced for £500,000, flats for £300,000
  [2, 0, 2, 7, 36, 15], // South: detached for £900,000
  [3, 3, 5, 3, 14, 6], // West: only flats
]
const HOMES = {
  types: ['detached', 'terraced', 'semi', 'flat'], ages: ['victorian', 'edwardian', '1920s', '1950s', '1980s', 'newer'], years: 5, price_step: 25_000, size_step: 10,
  ward: SOLD.map(([ward]) => ward), type: SOLD.map(([, type]) => type), age: SOLD.map(([, , age]) => age), rooms: SOLD.map(([, , , rooms]) => rooms),
  price: SOLD.map(([, , , , price]) => price), size: SOLD.map(([, , , , , size]) => size), n: SOLD.map(() => 40),
}
const changes = (n: number) => Object.fromEntries(HOMES.types.flatMap((type) => [1, 2, 3, 5, 10].map((years) => [`price_change_${type}_${years}`, Array(n).fill(type === 'flat' ? -4 : 6)])))
const areas = (id: string[], borough: string[], values: object) => ({ id, name: id, borough, residents: id.map(() => 10_000), centre: id.map((_, at) => [at / 100, 51.5]), values: { ...changes(id.length), ...values } })
const text = { name: '', source: 'made_up', unit: 'homes' }
const FILES: Record<string, object> = {
  'metrics.json': {
    format: 1, groups: {}, licences: {}, sources: {},
    search: { bedrooms: { ...text, rooms: { 2: 3, 3: 4, 4: 6, 5: 8 } }, price: { ...text, unit: 'pounds', good: 'low' }, change: { ...text, unit: 'change', good: 'high' }, sold: { ...text, unit: 'per_year' }, minutes: { ...text, unit: 'minutes', good: 'low' } },
    metrics: { quiet: { ...text, good: 'high' }, crime: { ...text, unit: 'per_1000', good: 'low' }, outstanding_primary: { ...text, at_least: [1, 2] }, degree: { ...text, unit: 'percent' },
      rent: { ...text, unit: 'pounds_per_month', bedrooms: [1, 2, 3] }, price_change_flat: { ...text, unit: 'change', good: 'high', years: [1, 2, 3, 5, 10] } },
  },
  'wards.json': areas(['North', 'East', 'South', 'West'], ['Hill', 'Hill', 'Dale', 'Dale'], { quiet: [80, 40, 90, 60], crime: [50, 90, 30, 70], degree: [20, 30, 45, null], outstanding_primary_1: [100, 60, 0, 70], outstanding_primary_2: [20, 55, 0, 10] }),
  'boroughs.json': areas(['Hill', 'Dale'], ['Hill', 'Dale'], { quiet: [60, 75], crime: [70, 50], degree: [25, 45], outstanding_primary_1: [80, 35], outstanding_primary_2: [40, 5] }),
  'sold_homes.json': HOMES,
  'stations.json': [{ id: KINGS_CROSS, name: "King's Cross", lat: 51.5, lon: 0.03 }, { id: 'far', name: 'Harrow-on-the-Hill & Dale', lat: 52, lon: 0 }],
  [`commute/${KINGS_CROSS}.json`]: {
    wards: [40, 20, 30, null], boroughs: [25, 30], one_change: { wards: [45, 20, 35, null], boroughs: [25, 35] }, direct: { wards: [55, 25, null, null], boroughs: [40, null] },
  },
}

export async function ready() {
  await load(async (name) => FILES[name])
  await loadStation(KINGS_CROSS)
}
