import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { data } from '../src/data.ts'
import { greens, shades } from '../src/colours.ts'
import { areasNamed, fitting } from '../src/names.ts'
import { ANY_DISTANCE, column, market, options, rank, scale, search, usualFor, type Choices } from '../src/search.ts'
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

test('what a home for sale usually costs', () => {
  const usual = (area: number, advert: Partial<Parameters<typeof usualFor>[2]>) => usualFor('wards', area, { type: 'terraced', m2: null, bedrooms: null, ...advert })
  const [small, between, big] = [90, 95, 100].map((m2) => usual(0, { m2 })!)
  assert.ok(small < between && between < big)
  assert.equal(between, (small + big) / 2)
  assert.equal(usual(0, { type: 'house', m2: 95 }), between) // the advert doesn't say which kind of house
  assert.equal(usual(0, { bedrooms: 4 }), small) // without a size: a small home with 4 bedrooms
  assert.deepEqual([usual(0, { type: 'home', m2: 95 }), usual(0, { type: 'flat', m2: 50 }), usual(0, { m2: 300 })], [null, null, null]) // no type, no flats and no homes as big as that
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

test('direct, or with at most one change', () => {
  const by = (changes?: 'one_change' | 'direct', minutes = ANY_DISTANCE, musts = ['way']) => find({ places: [{ station: KINGS_CROSS, minutes, changes }], musts })
  assert.deepEqual([by().names, by('one_change').names, by('direct').names], [['East', 'South', 'North', 'West'], ['East', 'South', 'North'], ['East', 'North']])
  assert.deepEqual([by(undefined, 40).names, by('one_change', 40).names, by('direct', 40).names], [['East', 'South', 'North'], ['East', 'South'], ['East']])
  const nice = by('direct', 40, [])
  assert.deepEqual([nice.names, nice.all, nice.one], [['East', 'North', 'South', 'West'], 1, 3]) // the direct ones first, even if they take too long
  const both = find({ places: [{ station: KINGS_CROSS, minutes: 30 }, { station: KINGS_CROSS, minutes: 0, changes: 'direct' }] })
  assert.deepEqual(both.names, ['East'])
})

test('names are found the way people type them', () => {
  const fits = (text: string, name: string) => fitting(text)(name)
  for (const text of ["King's Cross", 'kings c', 'CROSS', ' kings  cross ']) assert.ok(fits(text, 'Kings Cross') && fits(text, "King's Cross"), text)
  for (const text of ['harrow on the hill', 'harrow-on', 'hill']) assert.ok(fits(text, 'Harrow-on-the-Hill'), text)
  assert.ok(fits('elephant and castle', 'Elephant & Castle') && fits('elephant & c', 'Elephant and Castle') && fits('st johns', "St. John's Wood"))
  assert.ok(!fits('ings', 'Kings Cross') && !fits('kings road', 'Kings Cross'))
})

test('an area is found by its name, its borough, its postcode and a station nearby', () => {
  data.wards.district = ['N1', 'N1', 'S2', 'S20']
  const found = (text: string) => areasNamed(text).map(({ id }) => id)
  assert.deepEqual(found('north'), ['North'])
  assert.deepEqual(found('dale'), ['Dale', 'South', 'West', 'North', 'East']) // the borough, its areas, and then those around the station with this name
  assert.deepEqual([found('n1'), found('s2')], [['North', 'East'], ['South', 'West']])
  assert.deepEqual(areasNamed('kings cross').map(({ id, more }) => `${id}: ${more}`), ["West: Dale, near King's Cross", "South: Dale, near King's Cross", "East: Hill, near King's Cross"])
  assert.deepEqual(found('nowhere'), [])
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

test('a number has the list for your bedrooms, years and schools', () => {
  const list = (id: string, choices: Partial<Choices> = {}) => column(id, { ...NOTHING, ...choices })
  assert.deepEqual([list('quiet'), list('outstanding_primary'), list('outstanding_primary', { wishes: { outstanding_primary: '2' } })], ['quiet', 'outstanding_primary_1', 'outstanding_primary_2'])
  assert.deepEqual([list('rent'), list('rent', { bedrooms: 3 }), list('rent', { bedrooms: 5 })], ['rent_2', 'rent_3', 'rent_3']) // rents are only known for up to 3
  assert.deepEqual([list('price_change_flat'), list('price_change_flat', { years: 10 }), list('change')], ['price_change_flat_5', 'price_change_flat_10', 'change'])
})

test('the best and the worst quarter stand out, but never for facts', () => {
  const ranks = (id: string, ...numbers: (number | null)[]) => numbers.map((number) => rank(id, id, number))
  assert.deepEqual(ranks('crime', 20, 50, 90, 100, null), ['best', undefined, undefined, 'worst', undefined]) // the wards have 30 to 90
  assert.deepEqual(ranks('quiet', 20, 60, 90, 100), ['worst', undefined, undefined, 'best'])
  assert.deepEqual(ranks('degree', 0, 100), [undefined, undefined])
})

test('the more wishes an area misses, the lighter it is on the map, and without a must-have it has no colour', () => {
  const look = (choices: Partial<Choices>) => { const { colours, areas } = greens({ ...NOTHING, ...choices }); return [colours.length, areas.map((colour) => colour && colours.indexOf(colour))] }
  const wishes = { quiet: 'most', crime: 'below', outstanding_primary: '1' }
  assert.deepEqual(look({ wishes }), [4, [0, 2, 1, 0]])
  assert.deepEqual(look({ wishes, musts: ['quiet'] }), [3, [0, null, 1, 0]])
  const nowhere: Partial<Choices> = { price: 1, places: [{ station: KINGS_CROSS, minutes: 1 }], musts: [], wishes: { quiet: '101..', crime: '..0', degree: '101..', sold: '50' } }
  assert.deepEqual(look(nowhere), [6, [5, 5, 5, 5]]) // six missing wishes look like five
  const { colours } = greens({ ...NOTHING, ...nowhere })
  assert.deepEqual([...colours].sort(), colours) // from dark to light
  for (const wishes of [{ quiet: 'most' }, { quiet: 'most', crime: 'below' }] as Choices['wishes'][]) assert.ok(greens({ ...NOTHING, wishes }).colours[1] > colours[1]) // with few wishes, the steps are bigger
  assert.equal(new Set(greens(NOTHING).areas).size, 1) // no wishes yet
})

test('the map shows a number in steps', () => {
  const price = shades('price', { ...NOTHING, types: ['terraced'] }), quiet = shades('quiet', NOTHING), trend = shades('price_change_flat', NOTHING), way = shades(`to_${KINGS_CROSS}`, NOTHING)
  assert.deepEqual([price.areas[2], price.unknown, quiet.unknown], ['#B3B3B3', true, false]) // grey: no terraced houses are sold there
  assert.deepEqual([quiet.limits, quiet.areas.map((colour) => quiet.colours.indexOf(colour))], [[20, 40, 60, 80], [4, 2, 4, 3]])
  assert.deepEqual([trend.limits, trend.colours.indexOf(trend.areas[0])], [[-10, -2, 2, 10], 1]) // flats lost 4% in 5 years
  assert.deepEqual(way.areas.map((colour) => way.colours.indexOf(colour)), [1, 0, 1, -1])
  for (const { limits, colours } of [price, quiet, trend, way]) assert.equal(colours.length, limits.length + 1)
})

test('if most areas have nothing, the map needs fewer steps', () => {
  const { limits, colours, areas } = shades('outstanding_primary', { ...NOTHING, wishes: { outstanding_primary: '2' } })
  assert.deepEqual([limits.length, colours.length, new Set(areas).size], [4, 5, 3])
  const few = shades('degree', { ...NOTHING, level: 'boroughs' })
  assert.deepEqual([few.limits, few.areas.map((colour) => few.colours.indexOf(colour))], [[45], [0, 1]])
})
