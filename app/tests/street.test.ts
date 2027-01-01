import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { isFlag, street, type Picture } from '../src/street/rules.ts'
import { drawings, still } from '../src/street/svg.ts'
import { ready } from './small.ts'

before(ready)
const FRAME = { width: 390, ground: 192, tall: 136 }
const HOMES = Object.keys(drawings).filter((name) => drawings[name].size)
const WISHES = ['period_homes', 'outstanding_primary', 'primary_results', 'cafes_restaurants', 'nurseries', 'libraries', 'gyms', 'outstanding_secondary', 'grammar_schools', 'gardens', 'park', 'playgrounds', 'pubs', 'stations',
  'supermarkets', 'doctors', 'water', 'change', 'sold', 'quiet', 'crime', 'clean_air', 'woods', 'tube', 'proud', 'owned', 'closes', 'anything_else']
const picture = (more: Partial<Picture> = {}): Picture => ({ home: 'terraced_victorian', bedrooms: 3, size: 0, way: 45, price: '£700,000', note: '', levels: {}, musts: [], focus: 'all', ...more })
const things = (more: Partial<Picture>) => { const { near, far } = street(picture(more), FRAME); return [...far, ...near] }

test('there are 24 homes: four types from six periods', () => assert.equal(HOMES.length, 24))

test('every wish has a drawing, whether the area has it or not', () => {
  for (const wish of WISHES) for (const level of [-1, 1, 2, 3]) {
    const shown = things({ levels: { [wish]: level }, musts: [wish], focus: wish })
    for (const { drawing } of shown) assert.ok(drawings[drawing], drawing)
    assert.ok(shown.some((thing) => thing.wish === wish), `${wish} ${level}`)
    assert.ok(shown.some(({ id }) => id === `star ${wish}`), `star for ${wish}`)
  }
})

test('nothing appears twice, and every number is a number', () => {
  const levels = Object.fromEntries(WISHES.map((wish, at) => [wish, (at % 4) - 1 || 1]))
  for (const home of HOMES) for (const way of [0, 15, 45, 90, 999]) {
    const { near, far, camera, behind } = street(picture({ home, way, levels, second: true }), FRAME), all = [...far, ...near]
    assert.equal(new Set(all.map(({ id }) => id)).size, all.length)
    for (const { x, y, scale } of [...all, camera, behind]) assert.ok([x, y, scale].every(Number.isFinite))
  }
})

test('quiet streets send the cars away', () => {
  assert.ok(things({}).some(({ id }) => id === 'car'))
  assert.ok(!things({ levels: { quiet: 1 } }).some(({ id }) => id === 'car'))
})

test('a wish without a place of its own hangs there as a flag', () => assert.deepEqual(WISHES.filter(isFlag), ['tube', 'proud', 'owned', 'closes', 'anything_else']))

test('a still picture is one piece of SVG', () => assert.match(still(picture({ levels: { park: 1 } }), { ...FRAME, height: 246 }), /^<svg .*<\/svg>$/))
