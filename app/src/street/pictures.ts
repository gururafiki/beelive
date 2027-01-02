// From your choices, or from the numbers of an area, to a Neighborhood picture
import { ANY_DISTANCE, fits, isFact, options, value, wish, type Choices, type Option, type Result, type Wish } from '../search'
import { pounds } from '../words'
import type { Picture } from './rules'

// A street can show that an area has many old homes, but not that it has few.
const few = (choices: Choices, id: string) => id === 'period_homes' && wish(id, choices.wishes[id], choices).low == null
const levels = (choices: Choices, much: (id: string, option: string) => number) =>
  Object.fromEntries(Object.entries(choices.wishes).filter(([id]) => !few(choices, id)).map(([id, option]) => [id, much(id, option)]))
// How much of a wish: as many levels as it has options that hold, and at least one. Of a plain fact, only the options for "more" count.
const level = (id: string, holds: (option: Option) => boolean) => Math.max(1, options(id).filter((option) => (option.low != null || !isFact(id)) && holds(option)).length)
// Does a limit of your own ask for at least as much as an option?
const covers = ({ low = -Infinity, high = Infinity }: Wish) => (option: Option) => low >= (option.low ?? -Infinity) && high <= (option.high ?? Infinity)

// Without a limit, the price and the way home get no star.
const stars = ({ musts, price, places }: Choices) =>
  musts.filter((id) => (id === 'price' ? price : id !== 'way' || places.some(({ minutes, changes }) => changes || (minutes && minutes < ANY_DISTANCE))))

export const mine = (choices: Choices, more: Partial<Picture> = {}): Picture => ({
  home: `${choices.types.at(-1) ?? 'terraced'}_${choices.ages.at(-1) ?? 'victorian'}`,
  bedrooms: choices.bedrooms, size: choices.size, way: choices.places[0].minutes, second: choices.places.length > 1,
  price: choices.price ? pounds(choices.price) : 'Any price', note: choices.bedrooms ? `${choices.bedrooms}+ bedrooms` : 'Your home',
  levels: levels(choices, (id, option) => options(id).findIndex(({ key }) => key === option) + 1 || level(id, covers(wish(id, option, choices)))),
  musts: stars(choices), focus: 'all', last: Object.keys(choices.wishes).at(-1), ...more,
})

export function ofArea(choices: Choices, { market, wishes }: Result, area: number, more: Partial<Picture> = {}): Picture {
  const { places, bedrooms } = choices, has = (one: Wish) => fits(one, value(one, choices.level, market, area)), lost = wishes.filter((wish) => !has(wish)).map(({ id }) => (id.startsWith('to_') ? 'way' : id))
  return {
    home: market.look[area], bedrooms, size: 0, way: value({ id: '', column: `to_${places[0].station}`, must: false }, choices.level, market, area) ?? 120, second: places.length > 1,
    price: market.price[area] ? pounds(market.price[area]).replace(' or more', '+') : '', note: 'usually', // the sign is small
    levels: levels(choices, (id) => (lost.includes(id) ? -1 : level(id, ({ key }) => has(wish(id, key, choices))))),
    musts: stars(choices).filter((id) => !lost.includes(id)), focus: 'all', ...more,
  }
}
