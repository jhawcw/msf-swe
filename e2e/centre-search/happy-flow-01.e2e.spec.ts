import { expect, test, type PlaywrightTestArgs, type Request, type Route } from '@playwright/test'

const retrievalDatePattern =
  /(?:[1-9]|[12]\d|3[01]) (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}, (?:[1-9]|1[0-2]):[0-5]\d (?:am|pm)/
const freshnessPattern = new RegExp(`^Snapshot retrieved ${retrievalDatePattern.source} SGT · View source dataset$`)

test('a parent lands on the finder and searches for PCF Sparkletots in Woodlands', async ({
  page,
}: Pick<PlaywrightTestArgs, 'page'>): Promise<void> => {
  const search = 'PCF SPARKLETOTS PRESCHOOL @ WOODLANDS'
  const sourceUrl = 'https://data.gov.sg/datasets/d_696c994c50745b079b3684f0e90ffc53/view'
  const requestGate = Promise.withResolvers<void>()
  await page.route('**/api/centres?**', async (route: Route): Promise<void> => {
    await requestGate.promise
    await route.continue()
  })
  await page.goto('/')
  await expect(page.getByRole('status')).toHaveText('Finding centres…')
  await expect(page.getByLabel('Loading centres')).toHaveAttribute('aria-busy', 'true')
  await expect(page.getByRole('list', { name: 'Centre search results' })).toHaveCount(0)
  requestGate.resolve()
  const results = page.getByRole('list', { name: 'Centre search results' })
  await expect.poll((): Promise<number> => results.getByRole('listitem').count()).toBeGreaterThanOrEqual(12)
  await page.unroute('**/api/centres?**')
  await expect(page.getByLabel('Loading centres')).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveText(/^[\d,]+ centres found · Showing 1–12$/)
  expect((await page.locator('.freshness').innerText()).replace(/\s+/g, ' ').trim()).toMatch(freshnessPattern)
  await expect(page.getByRole('heading', { level: 1, name: 'Small steps. Bright beginnings.' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'Where would you like to start?' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'Explore Singapore’s preschools' })).toBeVisible()
  await expect(page.getByText('Search by centre name, street address, or postal code.', { exact: true })).toBeVisible()
  await expect(page.getByText('A helpful starting point, not an enrolment service.', { exact: true })).toBeVisible()
  const input = page.getByRole('searchbox', { name: 'Centre name, address, or postal code' })
  await expect(input).toHaveAttribute('placeholder', 'Try “Tampines”, “Sparkletots”, or “459067”')
  await expect(input).toHaveValue('')
  await expect(page.getByRole('link', { name: 'ECDA open data' })).toHaveAttribute('href', sourceUrl)
  await expect(page.getByRole('link', { name: 'View source dataset' })).toHaveAttribute('href', sourceUrl)

  const searchRequest = page.waitForRequest(
    (request: Request): boolean =>
      new URL(request.url()).pathname === '/api/centres' && new URL(request.url()).searchParams.get('q') === search,
  )
  await input.fill(search)
  await page.getByRole('button', { name: 'Find centres', exact: true }).click()
  const request = await searchRequest
  expect(request.method()).toBe('GET')
  expect(new URL(request.url()).pathname).toBe('/api/centres')
  expect(new URL(request.url()).searchParams.get('page')).toBe('1')
  await expect(page).toHaveURL(/\?q=PCF\+SPARKLETOTS\+PRESCHOOL\+%40\+WOODLANDS$/)
  await expect(results.getByRole('heading', { name: 'PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 604 (CC)', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: `Centres matching “${search}”` })).toBeVisible()
  expect(await results.getByRole('heading').allTextContents()).toEqual(
    expect.arrayContaining([expect.stringMatching(/^PCF SPARKLETOTS PRESCHOOL @ WOODLANDS/i)]),
  )
  const centre = results.getByRole('listitem').filter({
    has: page.getByRole('heading', { name: 'PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 604 (CC)', exact: true }),
  })
  await expect(centre.getByText('604,WOODLANDS DRIVE 42,#01-11,730604', { exact: true })).toBeVisible()
  await expect(centre.getByText('Singapore 730604', { exact: true })).toBeVisible()
  await expect(centre.getByText('ST0137', { exact: true })).toBeVisible()
  await expect(page.getByRole('status')).toHaveText(/^[1-9]\d* centres? found · Showing 1–[1-9]\d*$/)
  await expect(page.getByRole('button', { name: 'Clear search', exact: true })).toBeVisible()
  expect((await page.locator('.freshness').innerText()).replace(/\s+/g, ' ').trim()).toMatch(freshnessPattern)
  await page.reload()
  await expect(input).toHaveValue(search)
  await expect(results.getByRole('heading', { name: 'PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 604 (CC)', exact: true })).toBeVisible()
  await expect(centre.getByText('604,WOODLANDS DRIVE 42,#01-11,730604', { exact: true })).toBeVisible()
  await expect(centre.getByText('Singapore 730604', { exact: true })).toBeVisible()
  expect((await page.locator('.freshness').innerText()).replace(/\s+/g, ' ').trim()).toMatch(freshnessPattern)
  expect(await page.evaluate((): boolean => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
