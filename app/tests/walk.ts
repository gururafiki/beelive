// Small helpers for the tests in the browser
import { expect, type Page } from '@playwright/test'
import { EXAMPLE } from './example.ts'

export const MAP_SERVICE = 'https://tiles.openfreemap.org/**'

// Opens a page with the choices of the example, or with others. Only a website that is online loads the real map: here the
// walks must not fail because a free service is busy, and they shouldn't keep it busy.
export async function open(page: Page, path: string, choices: object = EXAMPLE) {
  const problems: string[] = []
  if (!process.env.WEBSITE) await page.route(MAP_SERVICE, (route) => route.fulfill({ json: { version: 8, sources: {}, layers: [] } }))
  page.on('pageerror', (error) => problems.push(error.message))
  // The developer build also looks for "npm start", which doesn't run here.
  page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes('WebSocket')) problems.push(message.text()) })
  await page.addInitScript((state) => { if (!localStorage.getItem('choices')) localStorage.setItem('choices', JSON.stringify({ state, version: 1 })) }, choices)
  await page.goto(path)
  return problems
}

// Made-up adverts, as "uv run beelive homes" would find them. No test asks GetMovely.
const advert = (n: number, more: object) => ({ price: 600000, bedrooms: 3, type: 'house', words: 'house', m2: 90, address: `Example Road ${n}`, listed: '2026-12-01', url: `https://example.org/${n}`, sure: true, ...more })
export const forSale = (page: Page, homes: object[] = [1, 2, 3, 4, 5, 6].map((n) => advert(n, n === 1 ? { price: 1000 } : n === 2 ? { m2: null, price: null, listed: null, sure: false } : {}))) =>
  page.route('http://localhost:8000/homes?*', (route) => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { homes, lost: 1, complete: true, url: 'https://example.org', credits: [] } }))

// Scrolls to a topic. The answer checks later that it is at the same height again.
export async function read(page: Page, topic: string) {
  const title = page.getByText(topic, { exact: true }), height = async () => (await title.boundingBox())?.y ?? 0
  await title.evaluate((title) => title.scrollIntoView())
  const before = await height()
  return () => expect.poll(async () => Math.abs((await height()) - before)).toBeLessThan(3)
}

// Everything in the Neighborhood picture that you can tap. Screen readers don't see it, because the houses below say the same.
export const inPicture = (page: Page) => page.getByLabel('Your Neighborhood picture').locator('[aria-hidden=true][tabindex="-1"]')

// The first number in a text, such as 1194 in "1,194 areas"
export const number = async (page: Page, id: string) => Number((await page.getByTestId(id).innerText()).replace(/,/g, '').match(/\d+/)?.[0] ?? 0)
export const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' })
export const heading = (page: Page, name: string | RegExp) => expect(page.getByRole('heading', { name }).first()).toBeVisible()
