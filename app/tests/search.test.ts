import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { data } from '../src/data.ts'
import { ANY_DISTANCE, market, options, scale, search, type Choices } from '../src/search.ts'
import { KINGS_CROSS, NOTHING } from './example.ts'
import { ready } from './small.ts'

before(ready)
const find = (choices: Partial<Choices>) => { const all = { ...NOTHING, ...choices }, result = search(all); return { ...result, names: result.list.map((area) => data[all.level].name[area]) } }

test('the typical price is the one in the middle', () => {
  const { price } = market({ ...NOTHING, types: ['terraced'] })
  assert.deepEqual(price, [425_000, 515_000, null, null]) // in the South and West, nobody sold a terraced house
})

test('only homes like yours count', () => {
  const sold = (choices: Partial<Choices>) => market({ ...NOTHING, ...choices }).sold
  assert.deepEqual(sold({}), [16, 16, 8, 8]) // a year
  assert.deepEqual(sold({ types: ['flat'] }), [0, 8, 0, 8])
  assert.deepEqual(sold({ ages: ['victorian', 'edwardian'] }), [16, 8, 0, 0])
  assert.deepEqual(sold({ bedrooms: 2 }), [16, 16, 8, 8]) // the flats have exactly two
  assert.deepEqual(sold({ bedrooms: 4 }), [0, 0, 8, 0])
  assert.deepEqual(sold({ size: 90 }), [16, 8, 8, 0])
})

test('a bigger home costs more', () => {
  const small = market({ ...NOTHING, types: ['terraced'] }), big = market({ ...NOTHING, types: ['terraced'], size: 120 })
  assert.ok(big.price[0]! > small.price[0]!)
  assert.equal(big.price[1], null) // all terraced houses in the East are smaller
})

test('flats and houses have their own price trend', () => {
  assert.equal(market({ ...NOTHING, types: ['flat'] }).change[1], -4)
  assert.equal(market({ ...NOTHING, types: ['terraced'] }).change[1], 6)
  assert.equal(market(NOTHING).change[1], 1) // both were sold equally often here
})

test('most homes decide what an area looks like', () => {
  assert.deepEqual(market({ ...NOTHING, types: ['terraced', 'detached'] }).look.slice(0, 3), ['terraced_victorian', 'terraced_edwardian', 'detached_1920s'])
})

test('without choices every area fits, the closest one first', () => {
  assert.deepEqual(find({}).names, ['East', 'South', 'North', 'West'])
})

test('must-haves leave areas out, other wishes only change the order', () => {
  const nice = find({ wishes: { quiet: 'most' } })
  assert.deepEqual([nice.names, nice.all, nice.one], [['South', 'North', 'West', 'East'], 3, 1])
  const must = find({ wishes: { quiet: 'most' }, musts: ['quiet'] })
  assert.deepEqual([must.names, must.all, must.one], [['South', 'North', 'West'], 3, 0])
})

test('it knows how many areas a wish costs', () => {
  const { without, all } = find({ price: 600_000, wishes: { quiet: 'most', outstanding_primary: '1' } })
  assert.equal(all, 2) // North and West
  assert.deepEqual(without, { price: 0, quiet: 1, outstanding_primary: 0 }) // without quiet streets, the East fits as well
})

test('the way home: too long, unknown, or any distance', () => {
  const within = (minutes: number) => find({ places: [{ station: KINGS_CROSS, minutes }] }).names
  assert.deepEqual(within(30), ['East', 'South'])
  assert.deepEqual(within(ANY_DISTANCE), ['East', 'South', 'North', 'West'])
  assert.deepEqual(within(0), within(ANY_DISTANCE))
})

test('average means the ward in the middle', () => {
  assert.deepEqual(options('crime').map(({ key, high }) => [key, high]), [['below', 70], ['lowest', 50]])
})

test('limits of your own: from, to, or both', () => {
  const degree = (limits: string) => find({ wishes: { degree: limits }, musts: ['degree'] }).names
  assert.deepEqual(degree('25..'), ['East', 'South'])
  assert.deepEqual(degree('..30'), ['East', 'North'])
  assert.deepEqual(degree('25..40'), ['East'])
  assert.deepEqual(find({ wishes: { crime: '..60' }, musts: ['crime'] }).names, ['South', 'North'])
})

test('a few extreme wards don’t stretch the slider, but for a plain fact all of them count', () => {
  assert.deepEqual(scale('crime'), { min: 30, max: 70, step: 1, average: 70 }) // the East has 90
  assert.deepEqual(scale('degree'), { min: 20, max: 45, step: 1, average: 30 })
})

test('whole boroughs', () => {
  assert.deepEqual(find({ level: 'boroughs', types: ['terraced'] }).names, ['Hill'])
})
