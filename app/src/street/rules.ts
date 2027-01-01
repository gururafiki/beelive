// The rules of the Neighborhood picture: from your choices, or from the numbers of an area, to a list of things and the
// place where each one stands. Your home stands at 0, 0, and up is minus.
import { data } from '../data.ts'
import drawings from './drawings.json' with { type: 'json' }

export type Picture = {
  home: string // a drawing, such as "terraced_victorian"
  bedrooms: number // each one lights a window
  size: number // m²
  way: number // minutes to London, 0 if nobody asked
  second?: boolean // somebody else travels too
  price: string // on the board. Without a price there is no board
  note: string // the small line above the price
  levels: Record<string, number> // for each wish how much of it there is: 1, 2 or 3. Below 0: wanted, but missing here
  musts: string[] // these get a star
  focus: string // where the camera looks: "home", "way", a wish or "all"
  last?: string // the wish that you tapped last stays in view if not all of them fit
  awake?: boolean // the cat is up, because nothing fits
}
export type Frame = { width: number; ground: number; tall: number; least?: number; most?: number }

type Place = { x: number; y: number; scale: number }
export type Thing = Place & {
  id: string
  drawing: string
  layer: number // higher ones stand in front
  comes: 'pop' | 'fade' | 'drive' | 'ride' | 'stays'
  wish: string // what a tap opens
  text?: string[]
}
export type Scene = { far: Thing[]; near: Thing[]; camera: Place; behind: Place }

// Every wish with a drawing of its own gets a plot, left or right of your home: [drawing, wish, width, how many at most, height]
const LEFT: [string, string, number, number, number][] = [
  ['old', 'period_homes', 94, 1, 105], ['school', 'outstanding_primary', 88, 3, 98], ['cafe', 'cafes_restaurants', 62, 3, 78],
  ['nursery', 'nurseries', 80, 1, 48], ['library', 'libraries', 74, 1, 68], ['gym', 'gyms', 60, 1, 64],
  ['secondary', 'outstanding_secondary', 124, 1, 92], ['grammar', 'grammar_schools', 106, 1, 112],
]
const RIGHT: typeof LEFT = [
  ['garden', 'gardens', 76, 1, 48], ['park', 'park', 102, 1, 52], ['playground', 'playgrounds', 92, 1, 42], ['pub', 'pubs', 80, 3, 100],
  ['station', 'stations', 76, 1, 74], ['market', 'supermarkets', 82, 1, 56], ['doctor', 'doctors', 60, 1, 50], ['pond', 'water', 108, 1, 32],
]
// These change something else in the street. All other wishes hang there as a flag, four on each string.
const ELSEWHERE = ['primary_results', 'change', 'sold', 'quiet', 'crime', 'clean_air', 'woods']
const PLOTS = [...LEFT, ...RIGHT], ON_A_STRING = 4, STRING = 84
export const isFlag = (wish: string) => !ELSEWHERE.includes(wish) && !PLOTS.some((plot) => plot[1] === wish)

const between = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n))

export function street(picture: Picture, { width, ground, tall, least = 0.62, most = 1.5 }: Frame): Scene {
  const { home, bedrooms, size, way, price, levels, musts, focus } = picture
  const has = (wish: string) => levels[wish] > 0, lacks = (wish: string) => levels[wish] < 0, wanted = (wish: string) => wish in levels

  // A bigger home is drawn bigger
  const grown = [0.92, 0.96, 1, 1.05, 1.1][Math.max(0, bedrooms - 1)] + (size ? (size - 50) / 20 : 0) * 0.03
  const [wide, high] = (drawings as unknown as Record<string, { size: number[] }>)[home].size, half = (wide * grown) / 2

  // Who stands where
  type Plot = { drawing: string; wish: string; x: number; width: number; height: number; n: number }
  const plots: Plot[] = [], flags = Object.keys(levels).filter(isFlag)
  let left = -half - 76, right = half + 36
  for (const side of [LEFT, RIGHT])
    for (const [name, wish, usual, atMost, height] of side.filter((plot) => wanted(plot[1])))
      for (let n = 0; n < between(levels[wish], 1, atMost); n++) {
        const big = name === 'park' && levels.park > 1, width = big ? 142 : usual
        const drawing = lacks(wish) ? `g_${name}` : name === 'cafe' ? `cafe${n}` : name === 'park' ? `park${big ? 2 : 1}` : name
        plots.push({ drawing, wish, x: side === LEFT ? left - width : right, width, height, n })
        side === LEFT ? (left -= width + 10) : (right += width + 10)
      }
  const strings = Array.from({ length: Math.ceil(flags.length / ON_A_STRING) }, () => (right += STRING + 10) - STRING - 10)
  const flagAt = (wish: string) => { const n = flags.indexOf(wish); return strings[Math.floor(n / ON_A_STRING)] + 11 + (n % ON_A_STRING) * 17 }

  // The camera: close to your home at first, further away with every wish, or right in front of one thing
  const full = right - left + 8, max = Math.min(most, tall / (high * grown))
  const plotsOf = (wish = '') => wanted(wish) && isFlag(wish) ? [{ x: strings[Math.floor(flags.indexOf(wish) / ON_A_STRING)], width: STRING, height: 62 }]
    : plots.filter((plot) => plot.wish === (wish === 'primary_results' ? 'outstanding_primary' : wish))
  const aim = plotsOf(focus), [last] = plotsOf(picture.last)
  let zoom = between(width / full, least, max), middle = (left + right) / 2
  if (focus === 'home') [zoom, middle] = [max, -16]
  else if (focus === 'way') { zoom = Math.min(max, 1.08); middle = half + 40 - width / zoom / 2 }
  else if (focus === 'change') [zoom, middle] = [Math.min(max, 1.2), -44]
  else if (aim.length) {
    const from = Math.min(...aim.map(({ x }) => x)), to = Math.max(...aim.map(({ x, width }) => x + width))
    zoom = between(Math.min((width * 0.74) / (to - from), (tall + 4) / aim[0].height), 0.62, 1.75)
    middle = (from + to) / 2
  }
  else if (focus === 'quiet') [zoom, middle] = [Math.min(max, 1.25), -half]
  else if (focus === 'crime') [zoom, middle] = [Math.min(max, 1.25), half - 20]
  else if (focus === 'clean_air' || focus === 'woods') [zoom, middle] = [Math.min(max, 0.9), half]
  else if (width / zoom < full - 1) middle = last ? between(last.x + last.width / 2, left + width / zoom / 2 - 4, right - width / zoom / 2 + 4) : 0

  const far: Thing[] = [], near: Thing[] = [], small = 1 / Math.max(zoom, 0.78) // signs stay readable from further away
  const add = (to: Thing[], layer: number, id: string, drawing: string, x = 0, y = 0, scale = 1, comes: Thing['comes'] = 'pop', wish = '', text?: string[]) =>
    to.push({ id, drawing, x, y, scale, layer, comes, wish, text })

  // Far away: the longer the way, the smaller the city and the wilder the land
  const city = !way ? 0 : way <= 20 ? 1.6 : way <= 90 ? between(1.42 - (way - 30) * 0.0185, 0.3, 1.6) : 0, wild = way ? between((way - 30) / 62, 0, 1) : 0.4
  add(far, 0, 'far', 'far', 0, 62 * (1 - wild), 1, 'stays')
  if (city) add(far, 1, 'city', 'city', -96 - 92 * city, -30, city, 'fade')
  if (way && wild > 0.7) add(far, 2, 'flock', 'flock', -128, -93, 1.15, 'fade')
  add(far, 3, 'hills', 'hills', 0, 0, 1, 'stays')
  if (wanted('woods')) add(far, 4, 'pines', lacks('woods') ? 'g_pines' : 'pines', lacks('woods') ? 30 : 0, -46, 1, 'fade', 'woods')

  // The street, from the back to the front
  const board = -half - 52
  if (way) add(near, 0, 'bridge', 'bridge', 0, 0, 1, 'fade')
  if (picture.second) add(near, 1, 'train2', 'train', half + 190, -53.5, 1, 'ride', 'way')
  if (way) add(near, 1, 'train', 'train', board - 14, -53.5, 1, 'ride', 'way')
  add(near, 2, 'lawn', 'lawn', 0, 0, 1, 'stays')
  for (const [tree, x] of [[0, left - 14], [2, right + 20], [1, right + 54], [2, left - 50]]) add(near, 3, `tree${near.length}`, `tree${tree}`, x)
  for (const { drawing, wish, x, n } of plots) add(near, 4, wish + n, drawing, x + (drawing === 'pub' ? 14 : 0), 0, 1, 'pop', wish)
  strings.forEach((x, n) => add(near, 4, `string${n}`, 'string', x, 0, 1, 'pop', flags[n * ON_A_STRING]))
  for (const wish of flags) add(near, 5, wish, flagOf(wish, lacks(wish)), flagAt(wish), -44, 1, 'fade', wish)
  add(near, 6, home, home, -half, 0, grown, 'pop', 'home')
  for (const [n, [hedge, x]] of ([['hedge', half + 3], ['hedge2', -half - 32], ['hedge2', -half - 60]] as const).entries()) add(near, 7, `hedge${n}`, hedge, x)
  add(near, 8, 'ground', 'ground', 0, 0, 1, 'stays')

  const school = plots.find(({ wish }) => wish === 'outstanding_primary'), children = school ? school.x + 4 : left + 8
  if (has('outstanding_primary')) for (const { wish, x, n } of plots) if (wish === school!.wish) add(near, 9, `medal${n}`, 'medal', x + 60, -92, small, 'pop', wish)
  if (wanted('primary_results') && !(lacks('primary_results') && lacks('outstanding_primary')))
    add(near, 9, 'children', lacks('primary_results') ? 'g_kids' : 'kids', children, 9, 1, 'pop', 'primary_results')
  if (levels.primary_results > 1) add(near, 9, 'more children', 'kids', children - 4, 15, 1.1, 'pop', 'primary_results')
  add(near, 9, 'lamp', 'lamp', half + 38, 9)
  if (wanted('crime') || full > 330) add(near, 9, 'second lamp', 'lamp', left + 2, 9, 1, 'pop', wanted('crime') ? 'crime' : '')
  if (wanted('crime')) add(near, 9, 'bike', lacks('crime') ? 'g_bike' : 'bike', half + 2, 10, 1, 'pop', 'crime')
  if (wanted('sold')) add(near, 9, 'sold', 'sold', half + 8, 7, small * 0.9, 'pop', 'sold')
  if (price) add(near, 9, 'board', 'sign', board - 6, 4, small, 'pop', 'price', [picture.note, price])
  if (wanted('change')) add(near, 9, 'trend', has('change') ? 'up' : 'down', board + 20 * small, 4 - 80 * small, small, 'fade', 'change')
  if (wanted('quiet') || picture.awake) add(near, 9, 'cat', has('quiet') ? 'cat' : 'awake', has('quiet') ? -half - 42 : -half - 40, 9, 1, 'pop', 'quiet')
  if (has('quiet')) add(near, 9, 'zz', 'zz', -half - 12, -12, 1, 'fade')

  // Quiet streets send the traffic away
  const across = width / zoom
  if (!has('quiet')) add(near, 10, 'car', 'car1', middle + across * 0.12, 29, 1, 'drive', wanted('quiet') ? 'quiet' : '')
  if (lacks('quiet')) { add(near, 10, 'bus', 'bus', middle - across * 0.45, 35, 1, 'drive', 'quiet'); add(near, 10, 'second car', 'car2', middle + across * 0.33, 31, 1, 'drive', 'quiet') }
  if (wanted('clean_air')) add(near, 10, 'kite', lacks('clean_air') ? 'g_kite' : 'kite', half + 62, -128, 1, 'fade', 'clean_air')
  if (has('clean_air')) add(near, 10, 'birds', 'birds', half + 92, -150, 1.4, 'fade')

  // A star above every must-have
  const above: Record<string, [number, number]> = {
    price: [board - 8 - 3 * small, 4 - 76 * small], way: [board - 100, -98], quiet: [-half - 30, -24], primary_results: [children + 34, -24], sold: [half + 24, -40],
    change: [board + 60 * small, 4 - 92 * small], woods: [right + 20, -92], clean_air: [half + 62, -158], crime: [half + 16, -14],
  }
  for (const wish of musts) {
    if (wish === 'price' ? !price : wish === 'way' ? !way : !wanted(wish)) continue
    const plot = plots.find((one) => one.wish === wish)
    const [x, y] = above[wish] ?? (plot ? [plot.x + plot.width / 2, -plot.height - 12] : [flagAt(wish) + 8, -58])
    add(near, 11, `star ${wish}`, 'star', x, y, small, 'pop', wish)
  }
  return {
    far, near,
    camera: { x: width / 2 - middle * zoom, y: ground, scale: zoom },
    behind: { x: width / 2 - middle * zoom * 0.3, y: ground, scale: 0.62 + 0.38 * zoom }, // what is further away moves less
  }
}

// Most wishes share the flag of their group.
const flagOf = (wish: string, missing: boolean) => `${missing ? 'g_' : ''}f_${`f_${wish}` in drawings ? wish : (data?.catalogue.metrics[wish]?.group ?? 'homes')}`
