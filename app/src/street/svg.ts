// From the names of drawings to SVG text. All drawings are in drawings.json.
import all from './drawings.json' with { type: 'json' }
import { street, type Frame, type Picture, type Thing } from './rules.ts'

// "box" is [left, top, width, height]. Homes also have their size, and five lights: one for each bedroom.
export const drawings = all as unknown as Record<string, { box: number[]; art: string; lights?: string[]; size?: number[] }>

// The board says the price, and above it in small letters for which home.
const line = (y: number, size: number, font: string, words: string) =>
  `<text x="33" y="${y}" text-anchor="middle" font-family="${font}" font-size="${size}" fill="#FFFFFF">${words}</text>`
const board = ([note, price]: string[]) => (note ? line(-64, 9, 'Figtree_700Bold', note) + line(-52, 13, 'Gabarito_700Bold', price) : line(-57, 15, 'Gabarito_700Bold', price))

// In the evening every colour gets darker and a bit blue, but windows, lamps and stars shine on
const LIGHTS = ['#FFDB7D', '#F5D27A', '#FFC83D']
export const darker = (colour: string, by = [0.5, 0.55, 0.7]) => `#${by.map((n, k) => Math.round(parseInt(colour.slice(1 + k * 2, 3 + k * 2), 16) * n).toString(16).padStart(2, '0')).join('')}`
const evening = (art: string) => art.replace(/#[0-9A-F]{6}/g, (colour) => (LIGHTS.includes(colour) ? colour : darker(colour)))

function art(name: string, bedrooms = 0, text?: string[], night = false) {
  const { art, lights = [] } = drawings[name], all = art + lights.slice(0, Math.max(1, bedrooms)).join('')
  return (night ? evening(all) : all) + (text ? board(text) : '')
}

// The drawing stands at the bottom, in the middle. The box gets the shape of the frame, because phones leave out what is beside it.
export function wrap(width: number, height: number, [x, y, w, h]: number[], inside: string) {
  const scale = Math.min(width / w, height / h), wide = width / scale, high = height / scale
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x - (wide - w) / 2} ${y - (high - h)} ${wide} ${high}" style="display:block">${inside}</svg>`
}

// A home, or only its middle part, so that a row of them looks like a terrace
export function homeIn(name: string, width: number, height: number, middle = false) {
  const [w, h] = drawings[name].size!, third = middle && name.startsWith('terraced')
  return wrap(width, height, third ? [w / 3, -h - 2, w / 3, h + 2] : [middle ? -1 : -5, -h - (middle ? 2 : 8), w + (middle ? 2 : 10), h + (middle ? 2 : 8)], art(name, 2))
}

// A part of a bigger picture, such as a hat or a front door. {a} and {b} are its colours. What doesn't exist stays empty.
export const piece = (name: string, a = '', b = '') => (drawings[name]?.art ?? '').replace(/{a}/g, a).replace(/{b}/g, b)

// A home as a part of a bigger picture: it stands on 0, 0. Of a terrace, CELL leaves only the first two houses, so that it goes on next door.
export const CELL = '<clipPath id="cell"><rect x="-17.5" y="-60" width="35" height="60"/></clipPath>'
export function homeAt(name: string, width: number, height: number, whole = false) {
  const [w, h] = drawings[name].size!, cut = !whole && name.startsWith('terraced'), part = cut ? (w * 2) / 3 : w
  const home = `<g transform="scale(${Math.min(width / part, height / h).toFixed(3)}) translate(${-part / 2} 0)">${art(name, 2)}</g>`
  return cut ? `<g clip-path="url(#cell)">${home}</g>` : home
}

// One drawing in its own box
export function svg(name: string, scale = 1, bedrooms = 0, text?: string[], night = false) {
  const { box } = drawings[name]
  return wrap(box[2] * scale, box[3] * scale, box, art(name, bedrooms, text, night))
}

// A few drawings on a small field of 110 x 72: [name, x, y, size]. The ground goes on at both sides, for wider tiles.
export type Placed = [name: string, x: number, y: number, scale: number]
const placed = (list: Placed[], bedrooms = 2) => list.map(([name, x, y, scale]) => `<g transform="translate(${x} ${y}) scale(${scale})">${art(name, bedrooms)}</g>`).join('')
export const FIELD = { width: 210, height: 72 }
export function field(list: Placed[], night = false) {
  const [sky, hill, floor] = night ? ['#3D5470', '#4C6B62', '#6C7480'] : ['#BFE3EC', '#B9D6A5', '#E9DFCF']
  return wrap(FIELD.width, FIELD.height, [-50, 0, 210, 72], `<rect x="-50" width="210" height="72" fill="${sky}"/><path d="M-50 56C-20 46 20 42 42 46S96 36 160 46V72H-50z" fill="${hill}"/>`
    + `<rect x="-50" y="65" width="210" height="8" fill="${floor}"/>${placed(list)}`)
}
// The same thing a few times next to each other, on a field of 104 x 72
export function several(name: string, n: number) {
  const [, , w, h] = drawings[name].box, [left] = drawings[name].box, size = Math.min(62 / h, 98 / (w * n)), from = (104 - w * n * size) / 2
  const one = (at: number): Placed => [name === 'cafe0' ? `cafe${at}` : name, from + (at * w - left) * size, 68, size]
  return wrap(104, 72, [0, 0, 104, 72], `<rect x="4" y="68" width="96" height="3" rx="1.5" fill="#CBBFAB"/>${placed(Array.from({ length: n }, (_, at) => one(at)))}`)
}

// The whole street as one still picture
export function still(picture: Picture, frame: Frame & { height: number }) {
  const { width, height } = frame, { far, near, camera, behind } = street(picture, frame)
  const layer = (place: { x: number; y: number; scale: number }, things: Thing[]) => `<g transform="translate(${place.x} ${place.y}) scale(${place.scale})">`
    + things.map(({ x, y, scale, drawing, text }) => `<g transform="translate(${x} ${y}) scale(${scale})">${art(drawing, picture.bedrooms, text)}</g>`).join('') + '</g>'
  return wrap(width, height, [0, 0, width, height], `<circle cx="${width * 0.82}" cy="${height * 0.2}" r="${height * 0.075}" fill="#FFF0C2"/>`
    + placed([['cloud', width * 0.18, height * 0.24, 1]]) + layer(behind, far) + layer(camera, near))
}
