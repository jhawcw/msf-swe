import { expect, test, type PlaywrightTestArgs, type Response } from '@playwright/test'

test('a parent removes an unavailable centre and completes a valid comparison', async ({
  page,
}: Pick<PlaywrightTestArgs, 'page'>): Promise<void> => {
  const responsePromise = page.waitForResponse((response: Response): boolean => new URL(response.url()).pathname === '/api/centres/compare')
  await page.goto('/compare?compare=618,999999')
  const response = await responsePromise
  expect(response.status()).toBe(404)
  const main = page.getByRole('main')
  await expect(main.getByRole('alert')).toContainText(
    'Centre 999999 is no longer listed. Remove it from the selection or return to results.',
  )
  await expect(main.getByRole('table')).toHaveCount(0)
  await expect(main.getByRole('button', { name: 'Retry', exact: true })).toHaveCount(0)
  await main.getByRole('button', { name: 'Remove Centre 999999 from comparison', exact: true }).click()
  await expect(page).toHaveURL('/compare?compare=618')
  await expect(main.getByRole('heading', { name: 'Select two or three centres', exact: true })).toBeVisible()
  await main.getByRole('link', { name: 'Back to results', exact: true }).click()
  await expect(page).toHaveURL('/?compare=618')
  await page
    .getByRole('searchbox', { name: 'Centre name, address, or postal code', exact: true })
    .fill('PCF SPARKLETOTS PRESCHOOL @ WOODLANDS')
  await page.getByRole('button', { name: 'Find centres', exact: true }).click()
  await expect(page).toHaveURL('/?q=PCF+SPARKLETOTS+PRESCHOOL+%40+WOODLANDS&compare=618')
  await expect(
    page.getByRole('checkbox', { name: 'Compare PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 604 (CC)', exact: true }),
  ).toBeChecked()
  await page.getByRole('checkbox', { name: 'Compare PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 649 (CC)', exact: true }).check()
  await expect(page).toHaveURL(/compare=618%2C1221$/)
  await page
    .getByRole('complementary', { name: 'Selected centres for comparison', exact: true })
    .getByRole('link', { name: 'Compare centres', exact: true })
    .click()
  await expect(main.getByRole('table', { name: 'Centre information and differences', exact: true }).getByRole('columnheader')).toHaveCount(
    3,
  )
  await expect(main.getByRole('alert')).toHaveCount(0)
})
