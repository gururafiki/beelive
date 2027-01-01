// On a computer, all questions and the map are on one page.
import { expect, test } from '@playwright/test'
import { button, heading, number, open } from './walk.ts'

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

test('pages that only phones have lead to the one page', async ({ page }) => {
  for (const path of ['/way', '/list', '/map']) {
    await open(page, path)
    await expect(page).toHaveURL('/')
    await expect(button(page, 'Add a wish')).toBeVisible()
  }
})
