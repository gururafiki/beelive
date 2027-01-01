// Links to the big portals, with your search filled in. Rightmove gets the outline of the area, the other two its postcode district.
import { data, type Level } from './data.ts'
import type { Choices } from './search.ts'

type Point = [lon: number, lat: number]
export type Shape = { type: 'Polygon'; coordinates: Point[][] } | { type: 'MultiPolygon'; coordinates: Point[][][] }

// An outline as a Google polyline with at most about 300 corners. Parts that lie apart are joined where they are closest.
export function outline({ type, coordinates }: Shape) {
  const parts = (type === 'Polygon' ? [coordinates] : coordinates).map(([ring]) => ring.slice(1)), step = Math.ceil(parts.flat().length / 300)
  const corners = parts.map((ring) => ring.filter((_, k) => k % step === 0)).filter((ring) => ring.length > 3).reduce((a, b) => {
    const [, j, k] = a.flatMap(([x, y], j) => b.map(([u, v], k) => [Math.hypot(x - u, y - v), j, k])).reduce((best, pair) => (pair[0] < best[0] ? pair : best))
    return [...a.slice(j), ...a.slice(0, j), ...b.slice(k), ...b.slice(0, k)]
  })
  const letters = (n: number): string => (n < 32 ? String.fromCharCode(n + 63) : String.fromCharCode(((n & 31) | 32) + 63) + letters(n >> 5))
  let before = [0, 0]
  return [...corners, corners[0]].map(([lon, lat]) => {
    const now = [lat, lon].map((v) => Math.round(v * 1e5)), steps = now.map((v, k) => v - before[k])
    before = now
    return steps.map((n) => letters(n < 0 ? ~(n << 1) : n << 1)).join('')
  }).join('')
}

export function portals(level: Level, area: number, shape: Shape, { types, bedrooms, price }: Choices) {
  const district = data[level].district?.[area], kind = !types.length || (types.includes('flat') && types.length > 1) ? 'property' : types[0] === 'flat' ? 'flats' : 'houses'
  const link = (name: string, url: string, wishes: Record<string, string | number>) => ({ name, url: `${url}?${new URLSearchParams(Object.entries(wishes).filter(([, value]) => value).map(([key, value]) => [key, `${value}`]))}`.replace(/\?$/, '') })
  const place = `${kind}/${district?.toLowerCase()}/`
  return [
    link('Rightmove', 'https://www.rightmove.co.uk/property-for-sale/find.html', {
      locationIdentifier: `USERDEFINEDAREA^${JSON.stringify({ polylines: outline(shape) })}`, minBedrooms: bedrooms, maxPrice: price, propertyTypes: types.map((type) => (type === 'semi' ? 'semi-detached' : type)).join(),
    }),
    ...(district ? [
      link('Zoopla', `https://www.zoopla.co.uk/for-sale/${place}`, { beds_min: bedrooms, price_max: price }),
      link('OnTheMarket', `https://www.onthemarket.com/for-sale/${place}`, { 'min-bedrooms': bedrooms, 'max-price': price }),
    ] : []),
  ]
}
