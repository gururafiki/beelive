// The way through the app on a phone. The numbers change every month, so the tests compare them with each other.
import { expect, test } from '@playwright/test'
import { NOTHING } from './example.ts'
import { button, forSale, heading, inPicture, MAP_SERVICE, number, open, read } from './walk.ts'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

test('from your home to homes for sale', async ({ page }) => {
  await forSale(page)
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
  await expect(page.getByTestId('greens')).toHaveText('Wishes missing01No colour: a must-have is missing') // only the park may be missing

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
  // The list of homes for sale is private, so a website that is online doesn't have it
  if (!process.env.WEBSITE) {
    await heading(page, /^6 homes for sale now, from £/)
    await expect(page.getByText('Far below usual')).toBeVisible()
    await expect(page.getByRole('link', { name: /Example Road/ })).toHaveCount(5)
    await button(page, 'Show all 6').click()
    await expect(page.getByRole('link', { name: /Example Road 6/ })).toHaveAttribute('href', 'https://example.org/6')
  }
  await page.goBack()
  await heading(page, name)
  expect(problems).toEqual([])
})

test('everything about an area: numbers, schools by name, and the way back', async ({ page }) => {
  const problems = await open(page, '/map')
  await page.getByRole('link', { name: /^Open / }).first().click()
  await heading(page, /^Everything about/)
  await button(page, /^Prices and costs/).click()
  await expect(page.getByText('Change over')).toBeVisible()
  await button(page, /^Schools/).click()
  await expect(page.getByText(/The average school has \d+%/)).toBeVisible()
  await expect(page.getByRole('link', { name: /near \d+ of 100 homes/ }).first()).toHaveAttribute('href', /reports\.ofsted\.gov\.uk/)
  await button(page, /^Safety/).click()
  await button(page, /^Burglary/).click()
  await expect(page.getByText(/^Recorded by the police in 12 months/)).toBeVisible()
  // A tap while the page is still moving
  await button(page, 'Make it a wish').evaluate((wish: HTMLElement) => {
    let n = 0
    const move = setInterval(() => { if (!wish.isConnected) clearInterval(move); else if (n++ === 5) wish.click(); else wish.scrollIntoView({ block: n % 2 ? 'center' : 'end' }) }, 20)
  })
  await heading(page, 'Burglary')
  await button(page, 'Done').click()
  await expect(page.getByText(/^Recorded by the police in 12 months/)).toBeInViewport() // the page is where you left it

  await button(page, 'On the map').click()
  await expect(page.getByTestId('headline')).toHaveText('Burglary')
  await expect(page.getByTestId('legend')).toBeVisible()
  await button(page, 'Colours').click()
  await page.getByRole('radio', { name: 'Typical price' }).click()
  await expect(page.getByTestId('headline')).toHaveText('Typical price')
  await expect(page.getByTestId('legend')).toContainText('£')
  await button(page, 'Show how well areas fit').click()
  await expect(page.getByTestId('headline')).toHaveText(/it all$/)
  expect(problems).toEqual([])
})

test('the next area opens at the topic that you were reading', async ({ page }) => {
  await forSale(page)
  const problems = await open(page, '/map'), card = page.getByRole('link', { name: /^Open / })
  await card.first().click()
  await button(page, /^Origin and religion/).click()
  await button(page, /Christian:/).click()
  const same = await read(page, 'Religion') // close to the end of the page
  await button(page, 'Prices and homes').click()
  await heading(page, 'See homes for sale now')
  await button(page, 'Back').click()
  await same()
  await button(page, 'Back').click()
  const name = (await card.nth(1).getAttribute('aria-label'))!.replace('Open ', '')
  await card.nth(1).click()
  await heading(page, `Everything about ${name}`)
  await same()
  await expect(button(page, /Christian:/)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name, exact: true })).toBeInViewport()

  // What you tap in the picture is explained at the top of the page
  await inPicture(page).first().dispatchEvent('click')
  await expect(page.getByText('Tap a house')).toBeInViewport()
  expect(problems).toEqual([])
})

test('who lives there, as pictures or as pie charts', async ({ page }) => {
  const problems = await open(page, '/area/E05013884'), groups = button(page, /% in all areas$/), pressed = groups.and(page.locator('[aria-pressed=true]'))
  for (const section of [/^Homes in the area/, /^People/, /^Origin and religion/]) await button(page, section).click()
  await expect(groups).toHaveCount(63) // in twelve topics

  // A tap on a group says more about it, and the next tap closes it again
  await button(page, /Terraced:/).click()
  await expect(page.getByText(/^Terraced houses: [\d.]+%/)).toBeVisible()
  await expect(page.getByText(/^In all areas together it is/)).toBeVisible()
  await button(page, /Flats:/).click()
  await expect(page.getByText(/^Terraced houses: /)).toBeHidden()
  await expect(page.getByText(/^Flats: [\d.]+%/)).toBeVisible()
  await button(page, /Flats:/).click()
  await expect(pressed).toHaveCount(0)

  // You can also tap somebody in the picture. Who stands on the left is from the first group.
  await button(page, /0–4:/).scrollIntoViewIfNeeded()
  const name = (await button(page, /0–4:/).boundingBox())!
  await page.mouse.click(name.x + 5, name.y - 40)
  await expect(pressed).toHaveAccessibleName(/^Ages, 0–4: \d+% here/)

  // What you like better stays, in all sections and after a restart
  await button(page, 'Pie charts').last().click()
  for (const choice of await button(page, 'Pie charts').all()) await expect(choice).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await button(page, /^Origin and religion/).click()
  await expect(button(page, 'Pie charts')).toHaveAttribute('aria-pressed', 'true')
  await button(page, /Christian:/).click()
  await page.getByText('On the map').click()
  await expect(page.getByText('Christian', { exact: true })).toBeVisible()
  await expect(page.getByText(/^\d+%, Christian$/).first()).toBeVisible() // on the cards
  expect(problems).toEqual([])
})

test('without the helper on this computer, there are only the links', async ({ page }) => {
  test.skip(!!process.env.WEBSITE, 'only the developer build looks for the helper')
  await page.route('http://localhost:8000/homes?*', (route) => route.abort())
  await open(page, '/map')
  await page.getByRole('link', { name: /^Open / }).first().click()
  await button(page, 'Prices and homes').click()
  await expect(page.getByText(/run “uv run beelive homes”/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Zoopla' })).toBeVisible()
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
  await expect(button(page, 'Bank')).toBeVisible()
  await expect(button(page, 'Kings Cross')).toHaveCount(0) // the first one already starts there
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

test('two streets next to each other, and you choose both', async ({ page }) => {
  const problems = await open(page, '/map')
  await page.getByRole('link', { name: /^Open / }).nth(1).click()
  await button(page, 'Compare').click()
  await heading(page, 'Which street?')
  await expect(page.getByText(/Would you pay|They cost about the same|less and gives up little/)).toBeVisible()
  const two = () => button(page, /^Change /).evaluateAll((all) => all.map((one) => one.getAttribute('aria-label')!.replace('Change ', ''))), [first, match] = await two()
  expect(match).not.toBe(first)

  await button(page, `Change ${match}`).click() // by its name
  await heading(page, `Compare with ${first}`)
  await expect(page.getByText('All boroughs')).toBeVisible()
  await page.getByRole('textbox', { name: 'Area' }).fill('merton')
  await button(page, /^Merton\s*The whole borough/).click()
  await expect.poll(two).toEqual([first, 'Merton'])

  await button(page, `Change ${first}`).click() // on the map
  await button(page, 'Choose on the map').click()
  await expect(page.getByTestId('headline')).toHaveText('Compare with Merton')
  const card = button(page, /^Compare with /).first(), chosen = (await card.getAttribute('aria-label'))!.replace('Compare with ', '')
  await card.click()
  await expect.poll(two).toEqual([chosen, 'Merton'])

  await button(page, `Change ${chosen}`).click()
  await page.getByRole('textbox', { name: 'Area' }).fill('walthamstow c')
  await button(page, /near Walthamstow Central/).first().click()
  await heading(page, 'Which street?')
  await page.goBack() // the lists are gone, so you are where you started
  await heading(page, first)
  await button(page, 'Back').click()
  await expect(page.getByTestId('headline')).toHaveText(/it all$/)
  expect(problems).toEqual([])
})

test('direct, or with one change', async ({ page }) => {
  const problems = await open(page, '/way'), any = await number(page, 'count')
  await expect(button(page, `Any ${any} areas`)).toHaveAttribute('aria-pressed', 'true')
  await button(page, /^Direct/).click()
  await expect(page.getByText('One train or bus, and up to 15 minutes on foot')).toBeVisible()
  await expect.poll(() => number(page, 'count')).toBeLessThan(any)
  const direct = await number(page, 'count')
  await button(page, /^At most 1/).click()
  await expect.poll(() => number(page, 'count')).toBeGreaterThan(direct)
  await button(page, /^Direct/).click()
  await button(page, 'Next').click()
  await button(page, 'Next').click()
  await expect(page.getByText('45 min from Kings Cross, direct')).toBeVisible()
  expect(problems).toEqual([])
})

test('no internet, and an app that is too old for the newest numbers', async ({ page }) => {
  await page.route('**/data/metrics.json', (route) => route.abort())
  await open(page, '/')
  await heading(page, 'The numbers didn’t arrive')
  await page.unroute('**/data/metrics.json')
  await button(page, 'Try again').click()
  await heading(page, 'Your home')

  await page.route('**/data/metrics.json', async (route) => route.fulfill({ json: { ...(await (await route.fetch()).json()), format: 99 } }))
  await page.reload()
  await heading(page, /^There is a newer/)
  await expect(button(page, 'Get the new one')).toBeVisible()
})

test('the map service doesn’t answer, and the areas are still on the map', async ({ page }) => {
  await open(page, '/map')
  await page.route(MAP_SERVICE, (route) => route.abort())
  await page.reload()
  await expect(page.getByRole('region', { name: 'Map' }).getByRole('button', { pressed: false }).first()).toBeVisible()
})

test('links to other websites open in a new tab', async ({ page }) => {
  const inNewTab = async (link: string | RegExp) => {
    await expect(page.getByRole('link', { name: link }).first()).toHaveAttribute('target', '_blank')
    await expect(page.locator('a[href^="http"]:not([target=_blank])')).toHaveCount(0)
  }
  await forSale(page)
  const problems = await open(page, '/prices/E05013884')
  await inNewTab('Rightmove')
  await page.goto('/area/E05013884')
  await button(page, /^Schools/).click()
  await inNewTab(/Primary School/)
  await page.goto('/about')
  await inNewTab('Map: OpenFreeMap')
  expect(problems).toEqual([])
})
