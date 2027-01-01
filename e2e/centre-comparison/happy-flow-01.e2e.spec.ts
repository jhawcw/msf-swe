import { expect, test, type PlaywrightTestArgs, type Response } from '@playwright/test'
import type { CentresComparisonResponse } from '~/types/index.ts'

test('a parent shortlists three centres, compares differences, removes one, and returns to the same search page', async ({
  page,
}: Pick<PlaywrightTestArgs, 'page'>): Promise<void> => {
  await page.goto('/?q=PCF+SPARKLETOTS+PRESCHOOL+%40+WOODLANDS')
  const shortlist = page.getByRole('complementary', { name: 'Selected centres for comparison', exact: true })
  const first = page.getByRole('checkbox', { name: 'Compare PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 604 (CC)', exact: true })
  const second = page.getByRole('checkbox', { name: 'Compare PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 649 (CC)', exact: true })
  const third = page.getByRole('checkbox', { name: 'Compare PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 801 (CC)', exact: true })
  await expect(shortlist.getByRole('button', { name: 'Compare centres', exact: true })).toBeDisabled()
  await first.check()
  await expect(page).toHaveURL(/compare=618$/)
  await expect(first).toBeChecked()
  await expect(shortlist.getByRole('button', { name: 'Compare centres', exact: true })).toBeDisabled()
  await second.check()
  await expect(second).toBeChecked()
  await expect(shortlist.getByRole('link', { name: 'Compare centres', exact: true })).toBeVisible()
  await expect(shortlist.getByRole('link', { name: 'Compare centres', exact: true })).toHaveAttribute(
    'href',
    '/compare?q=PCF+SPARKLETOTS+PRESCHOOL+%40+WOODLANDS&compare=618%2C1221',
  )
  await third.check()
  await expect(page).toHaveURL(/compare=618%2C1221%2C1470$/)
  await expect(shortlist).toContainText('3 of 3 centres selected. Remove a centre to add another.')
  await expect(
    page.getByRole('checkbox', { name: 'Compare PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 677 (CC)', exact: true }),
  ).toBeDisabled()
  await expect(first).toBeEnabled()

  await page.reload()
  await expect(first).toBeChecked()
  await expect(second).toBeChecked()
  await expect(third).toBeChecked()
  await page.getByRole('combobox', { name: 'Programme', exact: true }).selectOption('infant')
  await expect(page).toHaveURL(/programme=infant&compare=618%2C1221%2C1470$/)
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click()
  await expect(page).toHaveURL('/?q=PCF+SPARKLETOTS+PRESCHOOL+%40+WOODLANDS&compare=618%2C1221%2C1470')
  await page.getByRole('button', { name: 'Bedok', exact: true }).click()
  await expect(page).toHaveURL('/?q=Bedok&compare=618%2C1221%2C1470')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page).toHaveURL('/?q=Bedok&page=2&compare=618%2C1221%2C1470')
  const responsePromise = page.waitForResponse((response: Response): boolean => new URL(response.url()).pathname === '/api/centres/compare')
  await shortlist.getByRole('link', { name: 'Compare centres', exact: true }).click()
  const response = await responsePromise
  expect(response.status()).toBe(200)
  expect(new URL(response.url()).searchParams.get('ids')).toBe('618,1221,1470')
  const body: CentresComparisonResponse = await response.json()
  expect(body.centres.map((centre: { id: number }): number => centre.id)).toEqual([618, 1221, 1470])
  await expect(page).toHaveURL('/compare?q=Bedok&page=2&compare=618%2C1221%2C1470')
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { name: 'Compare centres', exact: true })).toBeVisible()
  await expect(
    main.getByText('Compare up to three centres side by side. Highlighted rows have different reported values.', { exact: true }),
  ).toBeVisible()
  await expect(
    main.getByText('Not reported means unknown, not unavailable. Confirm operating hours and availability with the centres.', {
      exact: true,
    }),
  ).toBeVisible()
  const table = main.getByRole('table', { name: 'Centre information and differences', exact: true })
  await expect(table.getByRole('columnheader')).toHaveText([
    'Details',
    'PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 604 (CC)',
    'PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 649 (CC)',
    'PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 801 (CC)',
  ])
  await expect(table.getByRole('rowheader')).toContainText([
    'Centre code',
    'Operator',
    'Address',
    'Postal code',
    'Second languages',
    'SPARK certification',
    'Weekday hours',
    'Saturday hours',
    'Extended operating hours',
    'Phone',
    'Email',
    'Website',
    'Source record updated',
  ])
  const languages = table.getByRole('row', { name: /^Second languages/ })
  await expect(languages).toHaveClass('comparison-different')
  await expect(languages.getByRole('cell')).toHaveText(['Chinese · Malay · Tamil', 'Chinese · Malay · Tamil', 'Chinese · Malay'])
  await expect(table.getByRole('row', { name: /^Phone/ })).toHaveClass('comparison-different')
  await expect(table.getByRole('row', { name: /^Phone/ }).getByRole('cell')).toHaveText(['63625530', '63668398', '63670347'])
  await expect(table.getByRole('row', { name: /^Weekday hours/ })).not.toHaveClass('comparison-different')
  await expect(table.getByRole('row', { name: /^Weekday hours/ }).getByRole('cell')).toHaveText([
    '07:00-19:00',
    '07:00-19:00',
    '07:00-19:00',
  ])
  await expect(table.getByRole('row', { name: /^Saturday hours/ }).getByRole('cell')).toHaveText([
    'Not reported',
    'Not reported',
    'Not reported',
  ])
  await expect(table.getByRole('row', { name: /^SPARK certification/ }).getByRole('cell')).toHaveText([
    'SPARK certified',
    'SPARK certified',
    'SPARK certified',
  ])
  await expect(table.getByRole('link', { name: '63625530', exact: true })).toHaveAttribute('href', 'tel:63625530')
  await expect(table.getByRole('link', { name: 'WS.CC.604@pcf.org.sg', exact: true })).toHaveAttribute(
    'href',
    'mailto:WS.CC.604@pcf.org.sg',
  )
  await expect(table.getByRole('link', { name: 'PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 604 (CC)', exact: true })).toHaveAttribute(
    'href',
    '/centres/618?q=Bedok&page=2&compare=618%2C1221%2C1470',
  )
  await expect(main.getByRole('link', { name: 'View source dataset', exact: true })).toHaveAttribute(
    'href',
    'https://data.gov.sg/datasets/d_696c994c50745b079b3684f0e90ffc53/view',
  )
  await expect(main.getByText(/^Snapshot retrieved/)).toContainText(/Snapshot retrieved \d{1,2} [A-Za-z]{3} \d{4}, \d{1,2}:\d{2} [ap]m SGT/)
  expect(await page.evaluate((): boolean => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await shortlist
    .getByRole('button', { name: 'Remove PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 801 (CC) from comparison', exact: true })
    .click()
  await expect(page).toHaveURL('/compare?q=Bedok&page=2&compare=618%2C1221')
  await expect(table.getByRole('columnheader')).toHaveCount(3)
  await expect(languages).not.toHaveClass('comparison-different')
  await page.reload()
  await expect(table.getByRole('columnheader')).toHaveCount(3)
  await expect(shortlist).toContainText('2 of 3 centres selected.')
  await main.getByRole('link', { name: 'Back to results', exact: true }).click()
  await expect(page).toHaveURL('/?q=Bedok&page=2&compare=618%2C1221')
  await expect(page.getByRole('searchbox', { name: 'Centre name, address, or postal code', exact: true })).toHaveValue('Bedok')
  await expect(page.getByRole('navigation', { name: 'Search result pages', exact: true })).toContainText('Page 2')
  await shortlist.getByRole('button', { name: 'Clear selection', exact: true }).click()
  await expect(page).toHaveURL('/?q=Bedok&page=2')
  await expect(shortlist.getByRole('button', { name: 'Compare centres', exact: true })).toBeDisabled()
})
