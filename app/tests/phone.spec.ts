// The way through the app on a phone. The numbers change every month, so the tests compare them with each other.
import { expect, test } from '@playwright/test'
import { NOTHING } from './example.ts'
import { button, heading, number, open } from './walk.ts'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

test('from your home to homes for sale', async ({ page }) => {
  const problems = await open(page, '/', NOTHING)
  await heading(page, 'Your home')
  const everywhere = await number(page, 'count')
  expect(everywhere).toBeGreaterThan(1000)

  await button(page, 'Terraced').click()
  await button(page, '3+').click()
  await page.getByRole('slider', { name: /Typical price/ }).fill('10')
  await expect(page.getByTestId('price')).toHaveText('up to £700,000')
  await expect.poll(() => number(page, 'count')).toBeLessThan(everywhere)
  const atThisPrice = await number(page, 'count')

  await button(page, 'Next').click()
  await heading(page, 'Your way home')
  await expect(page.getByTestId('way')).toHaveText('up to 45 min')
  const closeEnough = await number(page, 'count')
  expect(closeEnough).toBeLessThan(atThisPrice)
  await page.getByRole('slider', { name: /Way home/ }).press('ArrowRight')
  await expect(page.getByTestId('way')).toHaveText('up to 50 min')
  await expect.poll(() => number(page, 'count')).toBeGreaterThan(closeEnough)

  await button(page, 'Next').click()
  await heading(page, /What would you love/)
  await button(page, 'Park nearby').click()
  await button(page, 'Quiet streets').click()
  await button(page, 'Adjust').click()
  await heading(page, 'Quiet streets')
  await page.getByRole('switch', { name: 'Must have' }).click()
  await button(page, 'Done').click()
  await button(page, 'Next').click()

  await heading(page, 'Your wishes')
  await expect(page.getByRole('group', { name: 'Must have' }).getByText('Quiet streets')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Nice to have' }).getByText('Park nearby')).toBeVisible()
  await button(page, 'Show them').click()
  await expect(page.getByTestId('headline')).toHaveText(/^\d+ areas? ha(s|ve) it all$/)

  const card = page.getByRole('link', { name: /^Open / }).first(), name = (await card.getAttribute('aria-label'))!.replace('Open ', '')
  await card.click()
  await heading(page, name)
  await expect(page.getByText('4 of your 4 wishes')).toBeVisible()
  await button(page, /^Park nearby: \d+%$/).click()
  await expect(page.getByText(/homes have a park within 500 m/)).toBeVisible()

  await button(page, 'Prices and homes').click()
  await expect(page.getByText(/(more|less) than 5 years ago|about the same as 5 years ago/)).toBeVisible()
  const rightmove = new URL((await page.getByRole('link', { name: 'Rightmove' }).getAttribute('href'))!)
  expect(rightmove.hostname).toBe('www.rightmove.co.uk')
  expect(Object.fromEntries(rightmove.searchParams)).toMatchObject({ minBedrooms: '3', maxPrice: '700000', propertyTypes: 'terraced' })
  await page.goBack()
  await heading(page, name)
  expect(problems).toEqual([])
})

test('limits of your own, with a slider', async ({ page }) => {
  const problems = await open(page, '/wish/period_homes', NOTHING), limits = page.getByTestId('range')
  const end = (name: string) => page.getByRole('slider', { name: `Period homes, ${name}` }), all = await number(page, 'count')
  await expect(limits).toHaveText('any')
  await end('at least').fill('20')
  await expect(limits).toHaveText('at least 20%')
  await expect.poll(() => number(page, 'count')).toBeLessThan(all)
  await end('at most').fill('50')
  await end('at least').fill('70') // one end can't pass the other
  await expect(limits).toHaveText('50% to 50%')
  await end('at least').fill('20')
  await button(page, 'Done').click()
  await button(page, 'Next').click()
  await expect(page.getByText('Period homes: 20% to 50%')).toBeVisible()
  await page.getByText('Period homes: 20% to 50%').click()
  await button(page, 'Take this wish out').click()
  await expect.poll(() => number(page, 'count')).toBe(all)
  expect(problems).toEqual([])
})

test('every kind of wish has a page', async ({ page }) => {
  for (const id of ['park', 'outstanding_primary', 'crime', 'born_uk', 'change', 'built_since_2021', 'rail_noise', 'council_tax']) {
    const problems = await open(page, `/wish/${id}`, NOTHING)
    await expect(button(page, 'Done')).toBeVisible()
    expect(problems, id).toEqual([])
  }
})

test('your choices are still there after a restart', async ({ page }) => {
  await open(page, '/')
  await expect(page.getByTestId('price')).toHaveText('up to £700,000')
  await button(page, '4+').click()
  const areas = await number(page, 'count')
  await page.reload()
  await expect(button(page, '4+')).toHaveAttribute('aria-pressed', 'true')
  expect(await number(page, 'count')).toBe(areas)
})

test('a second place, and another station', async ({ page }) => {
  await open(page, '/way')
  const one = await number(page, 'count')
  await page.getByText('Someone else travels too?').click()
  await page.getByRole('textbox', { name: 'Station' }).fill('canary')
  await button(page, 'Canary Wharf').click()
  await expect(page.getByText('And from Canary Wharf, at most')).toBeVisible()
  await expect.poll(() => number(page, 'count')).toBeLessThan(one)
  await button(page, 'Remove the second place').click()
  await expect.poll(() => number(page, 'count')).toBe(one)
})

test('nothing fits: the picture says what would help', async ({ page }) => {
  await open(page, '/list', { ...NOTHING, types: ['detached'], bedrooms: 5, price: 200000, places: [{ station: '910GKNGX', minutes: 30 }], wishes: { park: 'all', quiet: 'all' } })
  await expect(page.getByText('Nothing fits.')).toBeVisible()
  await button(page, 'Show them').click()
  await expect(page.getByTestId('headline')).toHaveText('No area has it all')
  await expect(page.getByText('Loosen a must-have to see some')).toBeVisible()
})

test('two streets next to each other', async ({ page }) => {
  const problems = await open(page, '/map')
  await page.getByRole('link', { name: /^Open / }).nth(1).click()
  await button(page, 'Compare').click()
  await heading(page, 'Which street?')
  const rival = () => page.getByRole('link', { name: /^Open / }).last().getAttribute('aria-label'), before = await rival()
  await button(page, 'Another one').click()
  await expect.poll(rival).not.toBe(before)
  await expect(page.getByText(/Would you pay|They cost about the same|less and gives up little/)).toBeVisible()
  expect(problems).toEqual([])
})
