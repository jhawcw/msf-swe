import { expect, test, type PlaywrightTestArgs, type Request } from '@playwright/test'

test('a parent filters programme vacancies by month and status and restores them after reload', async ({
  page,
}: Pick<PlaywrightTestArgs, 'page'>): Promise<void> => {
  await page.goto('/?q=PCF+SPARKLETOTS+PRESCHOOL+%40+WOODLANDS')
  const results = page.getByRole('list', { name: 'Centre search results' })
  const centre = results.getByRole('listitem').filter({
    has: page.getByRole('heading', { name: 'PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 604 (CC)', exact: true }),
  })
  await expect(centre).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Month', exact: true })).toBeDisabled()
  await expect(page.getByRole('combobox', { name: 'Vacancy status', exact: true })).toBeDisabled()
  await page.getByRole('combobox', { name: 'Programme', exact: true }).selectOption('infant')
  await expect(page).toHaveURL(/programme=infant$/)
  await expect(centre.getByText('Full', { exact: true })).toBeVisible()
  await page.getByRole('combobox', { name: 'Month', exact: true }).selectOption('third_month')
  await expect(page).toHaveURL(/programme=infant&month=third_month$/)
  await expect(centre.getByText('Limited', { exact: true })).toBeVisible()
  const requestPromise = page.waitForRequest(
    (request: Request): boolean =>
      new URL(request.url()).pathname === '/api/centres' && new URL(request.url()).searchParams.get('vacancy') === 'Limited',
  )
  await page.getByRole('combobox', { name: 'Vacancy status', exact: true }).selectOption('Limited')
  const request = await requestPromise
  expect(new URL(request.url()).searchParams.get('programme')).toBe('infant')
  expect(new URL(request.url()).searchParams.get('month')).toBe('third_month')
  expect(new URL(request.url()).searchParams.get('page')).toBe('1')
  await expect(page).toHaveURL(/programme=infant&month=third_month&vacancy=Limited$/)
  await expect(centre).toBeVisible()
  await expect(centre).toContainText('Infant care · In 2 months')
  await expect(results.locator('.vacancy-badge')).toHaveText(['Limited', 'Limited', 'Limited'])

  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Programme', exact: true })).toHaveValue('infant')
  await expect(page.getByRole('combobox', { name: 'Month', exact: true })).toHaveValue('third_month')
  await expect(page.getByRole('combobox', { name: 'Vacancy status', exact: true })).toHaveValue('Limited')
  await expect(centre.getByText('Limited', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click()
  await expect(page).toHaveURL('/?q=PCF+SPARKLETOTS+PRESCHOOL+%40+WOODLANDS')
  await expect(page.getByRole('combobox', { name: 'Programme', exact: true })).toHaveValue('')
  await expect(page.getByRole('combobox', { name: 'Month', exact: true })).toBeDisabled()
  await expect(centre).toBeVisible()
  await expect(results.locator('.vacancy-badge')).toHaveCount(0)
  expect(await page.evaluate((): boolean => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
