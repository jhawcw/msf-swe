import { expect, test, type PlaywrightTestArgs, type Route } from '@playwright/test'

test('a parent sees a request error and retries against the real backend', async ({
  page,
}: Pick<PlaywrightTestArgs, 'page'>): Promise<void> => {
  await page.route('**/api/centres?**', async (route: Route): Promise<void> => {
    await route.abort('failed')
  })
  await page.goto('/')
  const alert = page.getByRole('main').getByRole('alert')
  await expect(alert).toBeVisible()
  await expect(alert.getByRole('heading', { name: 'Let’s try that again' })).toBeVisible()
  await expect(alert).toContainText('Failed to fetch')
  await expect(page.getByRole('status')).toHaveText('We couldn’t load centre data.')
  await expect(alert.getByRole('button', { name: 'Retry', exact: true })).toBeVisible()
  await expect(alert.getByRole('button', { name: 'Reset search', exact: true })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Centre search results' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'View source dataset' })).toHaveCount(0)

  await page.unroute('**/api/centres?**')
  await alert.getByRole('button', { name: 'Retry', exact: true }).click()
  const results = page.getByRole('list', { name: 'Centre search results' })
  await expect.poll((): Promise<number> => results.getByRole('listitem').count()).toBeGreaterThanOrEqual(12)
  await expect(alert).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveText(/^[\d,]+ centres found · Showing 1–12$/)
  await expect(page.getByRole('link', { name: 'View source dataset' })).toBeVisible()
})
