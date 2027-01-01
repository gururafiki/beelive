// Finding stations, areas and boroughs by what you type
import { data, type Station } from './data.ts'

const plain = (text: string) => text.toLowerCase().replace(/&/g, ' and ').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

// "kings c", "cross" and "king's cross" all find "Kings Cross".
export const fitting = (text: string) => { const wanted = ` ${plain(text)}`; return (name: string) => ` ${plain(name)}`.includes(wanted) }

// The three areas around a station. A degree to the east is shorter than one to the north.
const around = ({ lat, lon }: Station) => data.wards.centre.map(([x, y], area) => ({ area, far: Math.hypot((x - lon) * 0.62, y - lat) })).sort((a, b) => a.far - b.far).slice(0, 3)

// Hardly anybody knows what their ward is called, so a borough, a postcode such as E17 or a station nearby finds it too.
export function areasNamed(text: string) {
  const fits = fitting(text), { wards, boroughs, stations } = data, found = new Map<string, string>()
  const add = (id: string, more: string) => { if (!found.has(id)) found.set(id, more) }
  boroughs.id.forEach((id, at) => { if (fits(boroughs.name[at])) add(id, 'The whole borough') })
  for (const names of [wards.name, wards.borough, wards.district!]) wards.id.forEach((id, at) => { if (fits(names[at] ?? '')) add(id, whereIs(at)) })
  for (const station of stations) if (fits(station.name)) for (const { area } of around(station)) add(wards.id[area], `${wards.borough[area]}, near ${station.name}`)
  return [...found].map(([id, more]) => ({ id, more }))
}
export const whereIs = (ward: number) => [data.wards.borough[ward], data.wards.district?.[ward]].filter(Boolean).join(', ')
