// Does a running website answer as it should? node deploy/check.mjs https://beelive.rafiki.guru [version]
import assert from 'node:assert/strict'

const [site, version] = process.argv.slice(2)
process.on('uncaughtException', (error) => { console.error(error.message); process.exit(1) })
const get = (path, headers) => fetch(site + path, { headers })
const header = (answer, name) => answer.headers.get(name) ?? ''

if (version) assert.equal((await (await get('/version.txt')).text()).trim(), version, 'another version is online')

const page = await get('/area/E05013884', { accept: 'text/html' }), html = await page.text()
assert.match(html, /<div id="root">/, 'every address should open the app')
assert.match(header(page, 'cache-control'), /no-cache/, 'browsers should ask for a newer version every time')
assert.doesNotMatch(html, /src="http/, 'the page should load nothing from others, such as the statistics of Cloudflare')

const app = await get(html.match(/src="(\/_expo\/[^"]+\.js)"/)[1])
assert.match(header(app, 'cache-control'), /immutable/, 'nobody should have to load the same version of the app again')
assert.match(header(await get('/maplibre-gl-worker.mjs'), 'content-type'), /javascript/, 'without this type the map stays empty')

for (const file of ['metrics.json', 'wards.json', 'sold_homes.json', 'wards.geojson', 'commute/910GKNGX.json']) {
  const numbers = await get(`/data/${file}`)
  assert.equal(numbers.status, 200, file)
  assert.match(header(numbers, 'content-encoding'), /gzip|br|zstd/, `${file} should come compressed`)
  assert.ok(Object.keys(await numbers.json()).length, `${file} is empty`)
  assert.equal((await get(`/data/${file}`, { 'if-none-match': header(numbers, 'etag') })).status, 304, `${file} should not load twice`)
}
assert.equal((await get('/data/nothing.json')).status, 404, 'numbers that are missing should be an error')
console.log(`${site} answers as it should`)
