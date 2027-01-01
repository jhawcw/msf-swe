import { expect, test, type PlaywrightTestArgs } from '@playwright/test'

test('a parent explores area pills and sees matching search results', async ({ page }: Pick<PlaywrightTestArgs, 'page'>): Promise<void> => {
  await page.goto('/')
  const results = page.getByRole('list', { name: 'Centre search results' })
  await expect.poll((): Promise<number> => results.getByRole('listitem').count()).toBeGreaterThanOrEqual(12)
  const originalNames = await results.getByRole('heading').allTextContents()
  const input = page.getByRole('searchbox', { name: 'Centre name, address, or postal code' })
  await expect(page.getByText('Explore an area', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Bedok', exact: true }).click()
  await expect(page).toHaveURL(/\?q=Bedok$/)
  await expect(input).toHaveValue('Bedok')
  await expect(page.getByRole('heading', { name: 'Centres matching “Bedok”' })).toBeVisible()
  await expect(results.getByRole('heading').first()).toHaveText('7oaks Preschool - Bedok Reservoir')
  expect(await results.getByRole('heading').allTextContents()).not.toEqual(originalNames)
  expect((await results.getByRole('listitem').allTextContents()).every((text: string): boolean => /bedok/i.test(text))).toBe(true)

  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page).toHaveURL(/\?q=Bedok&page=2$/)
  await expect(page.getByRole('navigation', { name: 'Search result pages' })).toContainText('Page 2 of')

  await page.getByRole('button', { name: 'Woodlands', exact: true }).click()
  await expect(page).toHaveURL(/\?q=Woodlands$/)
  await expect(input).toHaveValue('Woodlands')
  await expect(page.getByRole('heading', { name: 'Centres matching “Woodlands”' })).toBeVisible()
  await expect.poll((): Promise<number> => results.getByRole('listitem').count()).toBeGreaterThanOrEqual(12)
  expect((await results.getByRole('listitem').allTextContents()).every((text: string): boolean => /woodlands/i.test(text))).toBe(true)
  await expect(page.getByRole('navigation', { name: 'Search result pages' })).toContainText('Page 1 of')
  await expect(page.getByRole('status')).toHaveText(/^[\d,]+ centres found · Showing 1–12$/)

  await page.getByRole('button', { name: 'Tampines', exact: true }).click()
  await expect(page).toHaveURL(/\?q=Tampines$/)
  await expect(input).toHaveValue('Tampines')
  await expect(page.getByRole('heading', { name: 'Centres matching “Tampines”' })).toBeVisible()
  await expect(results.getByRole('heading').first()).toHaveText('3HOUSE KINDERGARTEN (TAMPINES)')
  expect((await results.getByRole('listitem').allTextContents()).every((text: string): boolean => /tampines/i.test(text))).toBe(true)
  await expect(page.getByRole('navigation', { name: 'Search result pages' })).toContainText('Page 1 of')
})
