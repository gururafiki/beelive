import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { somebody } from '../src/street/people.ts'
import { piece } from '../src/street/svg.ts'
import { colours, picture, pie, sign, split, usual } from '../src/street/twenty.ts'

// The topics as the pipeline knows them, so that nobody forgets to draw a new part
const YAML = readFileSync(new URL('../../pipeline/metrics.yaml', import.meta.url), 'utf8')
const TOPICS = [...YAML.matchAll(/^  (\w+): \{group: .*parts: \{(.*)\}\}$/gm)].map(([, topic, parts]) => ({ topic, ids: parts.match(/\w+(?=: )/g)! }))
const LIKE = 'terraced built_1900_1918', WHOLE = /^(?!.*(undefined|NaN|[{}])).+$/s

test('twenty always add up, and nobody is counted twice', () => {
  for (const shares of [[45.6, 38.6, 15.8], [1, 1, 1], [99.7, 0.3, 0], [14.3, 14.3, 14.3, 14.3, 14.3, 14.3, 14.2], [32.9, 18.9, 18.1, 16.8, 7.4, 5.9], [2.4, 2.4, 95.2]]) {
    const counts = split(shares, 20), all = shares.reduce((a, b) => a + b)
    assert.equal(counts.reduce((a, b) => a + b), 20)
    counts.forEach((count, at) => assert.ok(Math.abs(count - (shares[at] / all) * 20) < 1, `${shares} ${counts}`))
  }
})

test('every part of a whole can be drawn', () => {
  assert.equal(TOPICS.length, 12)
  for (const { topic, ids } of TOPICS) {
    const fills = colours(ids), parts = ids.map((id, at) => ({ id, share: 100 / ids.length, fill: fills[at] })), { twenty, behind, front } = picture(topic, parts, LIKE)
    assert.equal(new Set(fills).size, ids.length, topic)
    assert.deepEqual([...new Set(twenty)], ids.map((_, at) => at), topic)
    for (const art of [behind, front(() => true), pie(parts), ...parts.map((part) => sign(topic, part, LIKE))]) assert.match(art, WHOLE, topic)
  }
})

test('without colours, no two groups look the same', () => {
  for (const { topic, ids } of TOPICS) assert.equal(new Set(ids.map((id) => sign(topic, { id, share: 0, fill: '#000000' }, LIKE))).size, ids.length, topic)
})

test('in every religion people have light and dark skin, and nobody with a headscarf has a beard', () => {
  const has = (art: string, name: string) => art.includes(piece(name).split('"')[1])
  for (const id of TOPICS.find(({ topic }) => topic === 'religion')!.ids) {
    const all = Array.from({ length: 20 }, (_, at) => Array.from({ length: at + 1 }, (_, n) => somebody(id, n, at, '#000000', 0, 0, 1))).flat()
    assert.ok(new Set(all.map((art) => art.match(/r="8" fill="(#\w+)"/)![1])).size > 4, id)
    for (const art of all) assert.ok(!has(art, 'wear_scarf') || !has(art, 'beard'), id)
  }
})

test('everybody is from the same group', () => {
  const parts = ['owned', 'social_rent', 'private_rent'].map((id, at) => ({ id, share: at ? 0 : 100, fill: '#2F6DB0' }))
  assert.deepEqual(picture('tenure', parts, LIKE).twenty, Array(20).fill(0))
  assert.match(pie(parts), WHOLE)
})

test('the street looks like most homes of the area', () => assert.equal(usual((id) => ({ flats: 60, detached: 40, built_1919_1939: 80, built_since_2000: 20 })[id] ?? 0), 'flats built_1919_1939'))
