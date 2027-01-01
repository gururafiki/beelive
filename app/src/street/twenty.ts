// Numbers that together make a whole, as a picture: twenty people or homes, mixed as they are in the area. Or as a pie chart.
import { atHome, somebody } from './people.ts'
import { CELL, homeAt, piece } from './svg.ts'

export type Part = { id: string; share: number; fill: string }
type One = { id: string; fill: string; part: number; n: number; at: number } // number n of its part, and number "at" of all twenty

// A group keeps its colour everywhere, and "other" is grey. Parts with an order, like ages, go from light to dark.
const COLOURS = ['#2F6DB0', '#E8735A', '#7B4A96', '#E3A92F', '#178A75', '#EA9ABA', '#74AB5B'], GREY = '#B4C0C2', STEPS = ['#7FBEAE', '#65AA98', '#4A9583', '#2D816F', '#236B5B', '#195649', '#104137']
const OTHERS = ['mobile_homes', 'other_tenure', 'sharers', 'born_elsewhere', 'other_ethnic', 'other_religion']
export const colours = (ids: string[], ordered?: boolean) => ids.map((id, at) => (ordered ? STEPS[Math.round((at * 6) / (ids.length - 1))] : OTHERS.includes(id) ? GREY : COLOURS[at]))

// Whole numbers that add up to n, as close to the shares as possible
export function split(shares: number[], n: number) {
  const all = shares.reduce((sum, share) => sum + share, 0), exact = shares.map((share) => (share / all) * n), counts = exact.map(Math.floor), left = n - counts.reduce((sum, count) => sum + count, 0)
  exact.map((share, at) => [share - counts[at], at]).sort(([a], [b]) => b - a).slice(0, left).forEach(([, at]) => counts[at]++)
  return counts
}

export const WIDTH = 350
const SKY = '#DDF1F2', GROUND = '#E9DFCF', PALE = '#B5CED7', WHITE = '#FFFDF8'
const put = (x: number, y: number, scale: number, art: string) => `<g transform="translate(${x} ${y}) scale(${scale})">${art}</g>`
const box = (x: number, y: number, width: number, height: number, fill: string) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`

// Behind the people: [drawing, x, size], in pale colours
const row = (names: string[], size: number) => names.map((name, at): [string, number, number] => [`sign_${name}`, 31 + at * 58, size])
const BEHIND: Record<string, [string, number, number][]> = {
  born: row(['born_uk', 'born_europe', 'born_asia', 'born_africa', 'born_americas', 'born_elsewhere'], 1.9), religion: row(['christian', 'muslim', 'hindu', 'jewish', 'sikh', 'buddhist'], 1.85),
  ethnic: [['terraced_victorian', 2, 0.86], ['semi_1920s', 132, 0.86], ['terraced_edwardian', 224, 0.86]], age: [['tree1', 34, 1.5], ['playground', 66, 1.35], ['tree0', 212, 1.8], ['tree2', 312, 1.55]],
  education: [['library', 6, 1.2], ['secondary', 128, 1.15], ['grammar', 252, 1.05]], jobs: [['gym', 0, 1.1], ['doctor', 68, 1], ['cafe1', 150, 0.95], ['market', 204, 1.05], ['station', 284, 1]],
}

// Everything else stands in two rows of ten: [height of a row, what it looks like]
const TYPES: Record<string, string> = { detached: 'detached', semi_detached: 'semi', terraced: 'terraced', flats: 'flat' }
const PERIODS: Record<string, string> = { built_before_1900: 'victorian', built_1900_1918: 'edwardian', built_1919_1939: '1920s', built_1945_1982: '1950s', built_1983_1999: '1980s', built_since_2000: 'newer' }
const BEDS: Record<string, [x: number, y: number][]> = { bedrooms_1: [[0, -1.6]], bedrooms_2: [[0, -17], [0, -1.6]], bedrooms_3: [[0, -17], [-6.4, -1.6], [6.4, -1.6]], min_4_bedrooms: [[-6.4, -17], [6.4, -17], [-6.4, -1.6], [6.4, -1.6]] }
const car = (n: number, y: number, size: number) => put(-28 * size, y, size, piece(`car${1 + (n % 3)}`))
// What most homes of an area look like, such as "terraced built_1900_1918"
export const usual = (share: (id: string) => number) => [TYPES, PERIODS].map((all) => Object.keys(all).reduce((most, id) => (share(id) > share(most) ? id : most))).join(' ')
const home = ({ id }: One, like: string, whole?: boolean) => { const [type, age] = like.split(' '); return id === 'mobile_homes' ? piece('mobile') : homeAt(`${TYPES[id] ?? TYPES[type]}_${PERIODS[id] ?? PERIODS[age]}`, whole ? 46 : 35, 47, whole) }
const THINGS: Partial<Record<string, [tall: number, draw: (one: One, like: string, whole?: boolean) => string]>> = {
  types: [51, home], periods: [51, home], household: [51, ({ id, n, fill }) => piece('open_house', fill) + atHome(id, n)],
  bedrooms: [51, ({ id, n, fill }) => piece('open_house', fill) + piece('floor') + BEDS[id].map(([x, y], at) => put(x, y, x ? 0.98 : 1.75, piece('bed', COLOURS[(n + at * 2) % 5]))).join('')],
  tenure: [52, ({ id, fill }) => piece('door', fill, '#00000020') + piece(`door_${id}`)],
  cars: [36, ({ id, at }) => (id === 'no_car' ? put(-10, 0, 0.7, piece('bike')) : id === 'one_car' ? car(at, 0, 0.57) : car(at, -14.5, 0.5) + car(at + 1, 0, 0.55))],
}

// The picture of a topic: its height, who the twenty are and in how many rows they stand, what is behind, and everybody or some of them in front of it
export function picture(topic: string, parts: Part[], like: string) {
  const all: One[] = split(parts.map(({ share }) => share), 20).flatMap((count, part) => Array.from({ length: count }, (_, n) => ({ ...parts[part], part, n }))).map((one, at) => ({ ...one, at }))
  const [tall, draw] = THINGS[topic] ?? [], height = tall ? 2 * tall + 14 : 120, rows = [0, 1].map((at) => (at + 1) * ((tall ?? 0) + 7) - 4)
  const behind = box(0, 0, WIDTH, height, SKY) + (tall ? rows.map((y, at) => (topic === 'tenure' ? box(0, at * (tall + 7), WIDTH, tall + 4, at ? '#D9B48C' : '#C97B62') : '') + box(0, y, WIDTH, 4, GROUND)).join('')
    : BEHIND[topic].map(([name, x, size]) => (name.startsWith('sign') ? put(x, 92, size, piece(name, PALE, SKY)) : `<g opacity=".38">${put(x, 94, size, piece(name))}</g>`)).join('')
      + `<path d="M0 88C60 70 130 74 180 84S290 68 ${WIDTH} 82V120H0z" fill="#C6DFB6"/>${box(0, 107, WIDTH, 13, GROUND)}`)
  // People stand in two rows as for a photo. Nobody has exactly the same height.
  const place = (one: One) => (draw ? put(17.5 + (one.at % 10) * 35, rows[one.at < 10 ? 0 : 1], 1, draw(one, like)) : somebody(one.id, one.n, one.at, one.fill, 14.4 + one.at * 16.9, one.at % 2 ? 112 : 95, 0.87 * (1 + (((one.at * 13) % 7) - 3) / 100)))
  const front = (which: (part: number) => boolean) => { const some = all.filter(({ part }) => which(part)); return CELL + (draw ? some : [0, 1].flatMap((side) => some.filter(({ at }) => at % 2 === side))).map(place).join('') }
  return { height, twenty: all.map(({ part }) => part), rows: draw ? 2 : 1, behind, front }
}

// One of a group as a small picture in the square SIGN: a landmark, a home or a person. In most topics it is the same person
// for all groups, so that only their age or their clothes make the difference.
export const SIGN = [-24, -48, 48, 48]
const MODEL: Record<string, number> = { age: 13, education: 8, jobs: 4 }
export function sign(topic: string, { id, fill }: Part, like: string) {
  const own = piece(`sign_${id}`, WHITE, fill), [, draw] = THINGS[topic] ?? [], person = (y: number, scale: number) => somebody(id, 0, MODEL[topic] ?? 0, fill, 0, y, scale)
  const thing = draw?.({ id, fill, part: 0, n: 0, at: 0 }, like, true)
  return box(-24, -48, 48, 48, own ? fill : SKY) + (own ? put(0, -1, 0.94, own) : thing ? (topic === 'cars' ? put(0, -12, 1.25, thing) : put(0, -2, 0.88, thing)) : topic === 'age' ? person(-2, 0.66) : person(39, 1.22))
}

export function pie(parts: Part[], lit?: number) {
  const all = parts.reduce((sum, { share }) => sum + share, 0), point = (share: number) => `${(50 + 49 * Math.sin(share * 2 * Math.PI)).toFixed(2)} ${(50 - 49 * Math.cos(share * 2 * Math.PI)).toFixed(2)}`
  let from = 0
  return parts.map(({ share, fill }, part) => {
    const start = from, size = Math.min(share / all, 0.9999) // a full circle would end where it starts
    from += size
    return share ? `<path d="M50 50L${point(start)}A49 49 0 ${size > 0.5 ? 1 : 0} 1 ${point(from)}z" fill="${fill}" stroke="#FFFFFF" stroke-width="1.3" stroke-linejoin="round"${lit == null || lit === part ? '' : ' opacity=".25"'}/>` : ''
  }).join('')
}
