// The map coloured by one number, in up to five steps. "None" means that it shows how well areas fit.
import { create } from 'zustand'
import { data } from './data.ts'
import { column, market, metric, value, type Choices } from './search.ts'

export const useShown = create<{ id?: string }>(() => ({}))

const STEPS = ['#E5DCF9', '#C4ADEF', '#A17ADF', '#763FBA', '#451D74'], TURNS = ['#C94E0C', '#EEAD89', '#EFEFEC', '#BEA6EB', '#763FBA'], UNKNOWN = '#B3B3B3'
const CHANGES: Record<number, [small: number, big: number]> = { 1: [1, 3], 2: [1, 5], 3: [1, 5], 5: [2, 10], 10: [4, 20] } // in so many years

export function shades(id: string, choices: Choices) {
  const { unit, good, few = 20, many, years } = metric(id), { level } = choices, homes = market(choices), list = { id, column: column(id, choices), must: false }
  const numbers = data[level].id.map((_, area) => value(list, level, homes, area)), sorted = numbers.filter((number) => number != null).sort((a, b) => a - b)
  const [small, big] = years ? CHANGES[choices.years] : [5, 20]
  const limits = unit === 'homes' ? (good === 'low' ? [1, 5, 20, 50] : [20, 40, 60, 80]) : unit === 'minutes' ? [30, 45, 60, 90] : unit === 'change' ? [-big, -small, small, big] : many ? [few, many, 2 * many, 4 * many]
    : [...new Set([0.2, 0.4, 0.6, 0.8].map((share) => +sorted[Math.floor(sorted.length * share)].toPrecision(2)))].filter((limit) => limit > sorted[0]) // about as many areas in each group
  const colours = unit !== 'change' ? limits.map((_, at) => STEPS[Math.round((at * 4) / limits.length)]).concat(STEPS[4]) : good === 'low' ? [...TURNS].reverse() : TURNS
  return { limits, colours, unknown: numbers.includes(null), areas: numbers.map((number) => (number == null ? UNKNOWN : colours[limits.filter((limit) => number > limit || (number === limit && limit >= 0)).length])) }
}
