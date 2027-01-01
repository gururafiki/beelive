import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { outline, portals, type Shape } from '../src/portals.ts'
import { NOTHING } from './example.ts'
import { ready } from './small.ts'

before(ready)
const SQUARE: Shape = { type: 'Polygon', coordinates: [[[-0.1, 51.5], [-0.08, 51.5], [-0.08, 51.52], [-0.1, 51.52], [-0.1, 51.5]]] }
const TWO: Shape = { type: 'MultiPolygon', coordinates: [SQUARE.coordinates as [number, number][][], [[[-0.07, 51.5], [-0.05, 51.5], [-0.05, 51.52], [-0.07, 51.52], [-0.07, 51.5]]]] }

// Reads a Google polyline
function read(line: string) {
  const numbers: number[] = []
  for (let at = 0; at < line.length;) {
    let value = 0, shift = 0, letter
    do { letter = line.charCodeAt(at++) - 63; value |= (letter & 31) << shift; shift += 5 } while (letter >= 32)
    numbers.push(value & 1 ? ~(value >> 1) : value >> 1)
  }
  let lat = 0, lon = 0
  return Array.from({ length: numbers.length / 2 }, (_, k) => [(lon += numbers[k * 2 + 1]) / 1e5, (lat += numbers[k * 2]) / 1e5])
}

test('the outline comes back as it was, and is closed', () => {
  const corners = read(outline(SQUARE))
  assert.deepEqual(corners[0], corners.at(-1))
  assert.deepEqual(new Set(corners.map(String)), new Set(SQUARE.coordinates[0].map(String)))
})

test('two parts become one line that goes through all corners', () => {
  const corners = new Set(read(outline(TWO)).map(String))
  for (const corner of TWO.coordinates.flat(2)) assert.ok(corners.has(String(corner)))
})

test('your search is filled in', () => {
  const [rightmove, ...others] = portals('wards', 0, SQUARE, { ...NOTHING, types: ['semi', 'terraced'], bedrooms: 3, price: 700_000 }), wishes = new URL(rightmove.url).searchParams
  assert.deepEqual([wishes.get('minBedrooms'), wishes.get('maxPrice'), wishes.get('propertyTypes')], ['3', '700000', 'semi-detached,terraced'])
  assert.equal(JSON.parse(wishes.get('locationIdentifier')!.split('^')[1]).polylines, outline(SQUARE))
  assert.deepEqual(others, []) // without a postcode district there is no link to the others
})
