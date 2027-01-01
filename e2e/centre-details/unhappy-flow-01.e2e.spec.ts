import { expect, test, type PlaywrightTestArgs, type Response } from '@playwright/test'

test('a parent opens a missing centre and recovers to the finder', async ({ page }: Pick<PlaywrightTestArgs, 'page'>): Promise<void> => {
  const responsePromise = page.waitForResponse((response: Response): boolean => new URL(response.url()).pathname === '/api/centres/999999')
  await page.goto('/centres/999999')
  const response = await responsePromise
  expect(response.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1, name: 'Centre not found', exact: true })).toBeVisible()
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Centre not found. It may no longer be listed in the dataset.')
  await expect(page.getByRole('button', { name: 'Retry', exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: 'Back to results', exact: true }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('heading', { name: 'Where would you like to start?', exact: true })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Centre search results' }).getByRole('listitem')).toHaveCount(12)
})
