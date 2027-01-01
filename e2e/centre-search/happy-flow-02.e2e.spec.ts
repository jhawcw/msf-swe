import { expect, test, type PlaywrightTestArgs } from '@playwright/test'

test('a parent sees no matching centres and returns to browsing all centres', async ({
  page,
}: Pick<PlaywrightTestArgs, 'page'>): Promise<void> => {
  await page.goto('/')
  const results = page.getByRole('list', { name: 'Centre search results' })
  await expect.poll((): Promise<number> => results.getByRole('listitem').count()).toBeGreaterThanOrEqual(12)
  await page.getByRole('searchbox', { name: 'Centre name, address, or postal code' }).fill('no-centre-zzzzzzz')
  await page.getByRole('button', { name: 'Find centres', exact: true }).click()

  await expect(page).toHaveURL(/\?q=no-centre-zzzzzzz$/)
  await expect(page.getByRole('heading', { name: 'Centres matching “no-centre-zzzzzzz”' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'No centres found just yet' })).toBeVisible()
  await expect(page.getByRole('status')).toHaveText('0 centres found')
  await expect(page.getByText('Try a shorter centre name, a nearby street, or check the postal code.', { exact: true })).toBeVisible()
  await expect(results).toHaveCount(0)
  await expect(page.getByRole('alert').filter({ hasText: 'Let’s try that again' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Explore all centres', exact: true }).click()

  await expect(page).toHaveURL('/')
  await expect(page.getByRole('searchbox', { name: 'Centre name, address, or postal code' })).toHaveValue('')
  await expect.poll((): Promise<number> => results.getByRole('listitem').count()).toBeGreaterThanOrEqual(12)
  await expect(page.getByRole('heading', { name: 'Explore Singapore’s preschools' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'No centres found just yet' })).toHaveCount(0)
})
