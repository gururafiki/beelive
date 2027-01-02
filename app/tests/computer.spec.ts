// On a computer, all questions and the map are on one page.
import { expect, test } from '@playwright/test'
import { button, forSale, heading, inPicture, number, open, read } from './walk.ts'

test.use({ viewport: { width: 1440, height: 900 } })

test('choices on the left change the map on the right', async ({ page }) => {
  const problems = await open(page, '/')
  await expect(page.getByTestId('headline')).toHaveText(/areas have it all/)
  const before = await number(page, 'headline')
  await button(page, 'Add a wish').click()
  await button(page, 'Woods').click()
  await expect.poll(() => number(page, 'headline')).toBeLessThan(before)
  await button(page, 'Boroughs').click()
  await expect(page.getByTestId('headline')).toHaveText(/borough/)
  await button(page, 'Areas').click()

  const card = page.getByRole('link', { name: /^Open / }).nth(1), name = (await card.getAttribute('aria-label'))!.replace('Open ', '')
  await card.click()
  await heading(page, name)
  await expect(page.getByTestId('headline')).toBeVisible()
  await button(page, 'Back').click()
  await button(page, 'Back').click()
  await button(page, 'Start again').click()
  await expect(page.getByTestId('headline')).toHaveText(/to choose from/)
  expect(await number(page, 'headline')).toBeGreaterThan(1000)
  expect(problems).toEqual([])
})

test('the map shows any number, and the page stays open', async ({ page }) => {
  const problems = await open(page, '/')
  await button(page, 'Colours').click()
  await button(page, /^Safety/).click()
  await page.getByRole('radio', { name: 'All crime' }).click()
  await expect(page.getByTestId('headline')).toHaveText('All crime')
  await page.getByRole('radio', { name: 'Burglary' }).click()
  await expect(page.getByTestId('headline')).toHaveText('Burglary')
  await page.getByRole('radio', { name: /^How well areas fit/ }).click()
  await expect(page.getByTestId('headline')).toHaveText(/it all$/)
  expect(problems).toEqual([])
})

test('a tap on the map or a card changes the area, and you stay at the same topic', async ({ page }) => {
  await forSale(page)
  const problems = await open(page, '/'), card = page.getByRole('link', { name: /^Open / }), pin = page.getByRole('region', { name: 'Map' }).getByRole('button', { pressed: false }).first()
  const next = async (place: typeof pin) => { const name = (await place.getAttribute('aria-label'))!.replace('Open ', ''); await place.click(); return name }
  await card.first().click()
  await heading(page, /^Everything about/)
  for (const thing of await inPicture(page).all()) await thing.dispatchEvent('click')
  await expect(page).toHaveURL(/\/area\//)
  await button(page, /^Schools/).click()
  await button(page, /^Origin and religion/).click()
  const same = await read(page, 'Ethnic groups')
  for (const place of [pin, card.nth(4)]) {
    await heading(page, `Everything about ${await next(place)}`)
    await same()
  }
  await button(page, 'Prices and homes').click()
  await expect(page.getByText(`${await next(pin)}: `)).toBeVisible()
  const last = await next(card.nth(3))
  await expect(page.getByText(`${last}: `)).toBeVisible()
  await button(page, 'Back').click()
  await heading(page, `Everything about ${last}`)
  await same()
  expect(problems).toEqual([])
})

test('while you compare, a tap on the map chooses the other area', async ({ page }) => {
  const problems = await open(page, '/'), card = (at: number) => page.getByRole('link', { name: /^Open / }).nth(at)
  const first = (await card(0).getAttribute('aria-label'))!.replace('Open ', '')
  await card(0).click()
  await button(page, 'Compare').click()
  await expect(page.getByTestId('headline')).toHaveText(`Compare with ${first}`)
  const third = button(page, /^Compare with /).nth(2), name = (await third.getAttribute('aria-label'))!.replace('Compare with ', '')
  await third.click()
  await expect(button(page, `Change ${name}`)).toBeVisible()
  await expect(button(page, `Change ${first}`)).toBeVisible()
  await button(page, `Change ${first}`).click()
  await heading(page, `Compare with ${name}`)
  const pin = page.getByRole('region', { name: 'Map' }).getByRole('button', { pressed: false }).first(), other = (await pin.getAttribute('aria-label'))!
  await pin.click()
  await expect(button(page, `Change ${other}`)).toBeVisible()
  await expect(button(page, `Change ${name}`)).toBeVisible()
  expect(problems).toEqual([])
})

test('pages that only phones have lead to the one page', async ({ page }) => {
  for (const path of ['/way', '/list', '/map']) {
    await open(page, path)
    await expect(page).toHaveURL('/')
    await expect(button(page, 'Add a wish')).toBeVisible()
  }
})
