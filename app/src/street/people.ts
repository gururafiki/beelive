// People as drawings. Everybody looks a bit different, and their clothes say what the picture is about.
import { darker, piece } from './svg.ts'

type Look = [skin: number, hair: string, tone: string, more?: 'beard' | 'skirt']
type Outfit = { size?: number; wear?: string; colour?: string; item?: string; tone?: string } // 1 is the size of an adult. "tone" is another hair colour

const SKIN = ['#F7D7BA', '#F2C9A1', '#E8B48A', '#DDA67A', '#C98E63', '#AF774F', '#93603F', '#7B4F36'], TROUSERS = ['#2D3A42', '#3E5A70', '#7A5A45', '#2D3A42', '#5F7378']
const BLACK = '#22252B', BROWN = '#4A3A33', LIGHT = '#8A6A48', BLOND = '#DDB05A', RED = '#B8643A', GREY = '#C9CED0', SIDE = [0.86, 0.86, 0.86]

// In no group does everybody look the same.
const LOOKS: Record<string, Look[]> = {
  white_british: [[1, 'side', BROWN], [0, 'long', BLOND, 'skirt'], [0, 'short', RED], [1, 'bob', GREY], [1, 'bun', LIGHT], [0, 'bald', GREY, 'beard'], [0, 'long', RED]],
  black: [[7, 'afro', BLACK], [6, 'short', BLACK, 'beard'], [6, 'braids', BLACK, 'skirt'], [7, 'curly', BLACK], [5, 'bun', BLACK]],
  asian: [[4, 'side', BLACK, 'beard'], [5, 'long', BLACK], [2, 'bob', BLACK, 'skirt'], [1, 'short', BLACK], [5, 'bun', BLACK]],
  white_other: [[2, 'long', BROWN], [1, 'short', BLACK, 'beard'], [0, 'bob', BLOND, 'skirt'], [1, 'side', LIGHT], [2, 'curly', BLACK]],
  mixed: [[4, 'curly', BROWN], [5, 'puffs', BROWN, 'skirt'], [3, 'short', BROWN], [4, 'long', BROWN]],
  other_ethnic: [[3, 'long', BLACK], [4, 'short', BLACK, 'beard'], [2, 'bun', BROWN]],
  // Here some wear a sign of their religion, which has to go with their hair. No religion is tied to a skin colour.
  muslim: [[5, 'long', BLACK], [2, 'short', BLACK, 'beard'], [7, 'curly', BLACK], [1, 'long', LIGHT], [4, 'side', BROWN], [6, 'bob', BLACK, 'skirt']],
  sikh: [[5, 'short', BLACK, 'beard'], [3, 'long', BLACK], [2, 'short', GREY, 'beard'], [6, 'bun', BLACK, 'skirt'], [4, 'short', BROWN, 'beard'], [1, 'bob', BROWN]],
  jewish: [[1, 'short', BROWN, 'beard'], [4, 'curly', BLACK], [0, 'long', RED, 'skirt'], [6, 'short', BLACK], [2, 'bob', GREY], [3, 'side', LIGHT]],
}
const GROUPS = Object.keys(LOOKS).slice(0, 6)
// For every other topic people are mixed: two who stand next to each other are never from the same group.
const anybody = (at: number): Look => { const group = LOOKS[GROUPS[at % 6]]; return group[Math.floor(at / 6) % group.length] }

// What people of a group wear. The list starts again at its end, so with two outfits it is every second one.
const OUTFITS: Record<string, Outfit[]> = {
  under_5: [{ size: 0.44, item: 'balloon' }, { size: 0.5 }], age_5_to_14: [{ size: 0.7, item: 'bag' }, { size: 0.76, item: 'bag' }, { size: 0.64 }], age_15_to_19: [{ size: 0.9, wear: 'headphones' }, { size: 0.92 }],
  age_35_to_49: [{ wear: 'glasses' }, {}, {}, {}], age_50_to_64: [{ tone: '#8E9699' }, { tone: '#6E5F57', wear: 'glasses' }, { tone: '#A4ACAF' }], over_65: [{ tone: '#E4E7E8', item: 'stick', size: 0.94 }, { tone: '#D3D8DA', wear: 'glasses', size: 0.95 }],
  some_qualifications: [{ item: 'bag' }, { wear: 'helmet', item: 'tools' }, {}], degree: [{ wear: 'graduate', colour: '#22333B', item: 'scroll' }, { wear: 'graduate', colour: '#22333B' }],
  professionals: [{ item: 'tie' }, { item: 'folder', wear: 'glasses' }], technical_jobs: [{ item: 'palette' }, { wear: 'headphones' }], office_jobs: [{ wear: 'headset', item: 'folder' }],
  skilled_trades: [{ wear: 'helmet', item: 'tools' }], service_jobs: [{ item: 'apron' }], manual_jobs: [{ item: 'vest' }, { item: 'vest', wear: 'helmet' }],
  muslim: [{ wear: 'scarf' }, {}, {}], sikh: [{ wear: 'turban', colour: '#2C5588' }, {}], jewish: [{ wear: 'kippah', colour: '#3F7FC4' }, {}, {}],
}

// Somebody who stands on x, y
function person([skin, hair, own, more]: Look, { size = 1, wear, colour, item, tone = own }: Outfit, jacket: string, x: number, y: number, scale: number, trousers = TROUSERS[0]) {
  const face = SKIN[skin], side = darker(jacket, SIDE), hat = colour ?? side, head = `<g transform="translate(0 -55.5) scale(${(0.58 + 0.42 / size).toFixed(2)})">`, adult = size > 0.9 // the head of a child is big
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(scale * size).toFixed(3)})">${head}${piece(`hair_${hair}_behind`, tone)}</g>${more === 'skirt' ? piece('skirt', side, face) : piece('legs', trousers)}${piece('body', jacket, side)}${piece('hands', face, darker(face, SIDE))}${piece(`item_${item}`)}`
    + `${head}${piece(`wear_${wear}_behind`, hat)}${piece('face', face, skin > 4 ? '#FFF6EA' : '#8A4033')}${more === 'beard' && adult ? piece('beard', tone) : ''}${piece(`hair_${hair}`, tone)}${piece(`wear_${wear}`, hat, darker(hat, wear === 'graduate' ? [1.25, 1.25, 1.25] : SIDE))}</g></g>`
}
// Number n of a group, who is number "at" in the picture
export const somebody = (id: string, n: number, at: number, jacket: string, x: number, y: number, scale: number) =>
  person(LOOKS[id]?.[n % LOOKS[id].length] ?? anybody(at), OUTFITS[id]?.[n % OUTFITS[id].length] ?? {}, jacket, x, y, scale, TROUSERS[(at * 2 + n) % 5])

// Who is at home number n. Relatives look alike, parents of adults have grey hair, and who lives alone has a cat.
const KID = { size: 0.56 }, TODDLER = { size: 0.42 }, OLD = [{ tone: '#D3D8DA' }, { tone: '#A4ACAF' }], CLOTHES = ['#3F7FC4', '#E8735A', '#178A75', '#E3A92F', '#7B4A96', '#5F7378']
const relative = (family: number, at: number) => { const group = LOOKS[GROUPS[family % 5]]; return group[at % group.length] }
const FAMILIES: ((n: number) => [who: number, outfit?: Outfit][])[] = [() => [[0], [1], [2, KID]], (n) => [[n], [2, KID]], () => [[1], [0], [3, KID], [2, TODDLER]]]
const HOME: Record<string, (n: number) => [Look, Outfit?][]> = {
  families: (n) => FAMILIES[n % 3](n).map(([who, outfit]) => [relative(n + 1, who), outfit]),
  adult_children: (n) => [[relative(n * 3, 0), OLD[0]], [relative(n * 3, 1), OLD[1]], [relative(n * 3, 2)]],
  couples: (n) => (n % 3 < 2 ? [[anybody(n * 5)], [anybody(n * 5 + 7)]] : [[anybody(n * 5), OLD[0]], [anybody(n * 5 + 1), OLD[1]]]),
  living_alone: (n) => [[anybody(n * 7 + 3)]], sharers: (n) => [1, 6, 11].map((at) => [anybody(n * 3 + at)]),
}
export function atHome(id: string, n: number) {
  const all = HOME[id](n), step = [0, 0, 9.5, 8, 6.6][all.length], cat = id === 'living_alone' ? `<g transform="translate(-1 -1.4) scale(.26)">${piece(n % 2 ? 'awake' : 'cat')}</g>` : ''
  return all.map(([look, outfit = {}], at) => person(look, outfit, CLOTHES[(n * 2 + at * 3) % 6], (at - (all.length - 1) / 2) * step - (cat ? 4.5 : 0), -1.4, 0.42, TROUSERS[(n + at) % 5])).join('') + cat
}
