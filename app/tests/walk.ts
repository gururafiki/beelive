// Small helpers for the tests in the browser
import { expect, type Page } from '@playwright/test'
import { EXAMPLE } from './example.ts'

// Opens a page with the choices of the example, or with others
export async function open(page: Page, path: string, choices: object = EXAMPLE) {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  // The developer build also looks for "npm start", which doesn't run here.
  page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes('WebSocket')) problems.push(message.text()) })
  await page.addInitScript((state) => { if (!localStorage.getItem('choices')) localStorage.setItem('choices', JSON.stringify({ state, version: 1 })) }, choices)
  await page.goto(path)
  return problems
}

// The first number in a text, such as 1194 in "1,194 areas"
export const number = async (page: Page, id: string) => Number((await page.getByTestId(id).innerText()).replace(/,/g, '').match(/\d+/)?.[0] ?? 0)
export const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' })
export const heading = (page: Page, name: string | RegExp) => expect(page.getByRole('heading', { name }).first()).toBeVisible()
