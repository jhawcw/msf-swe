import { expect, test, type PlaywrightTestArgs, type Request } from '@playwright/test'

test('a parent opens a centre, checks hours and contacts, and returns to the same filtered results', async ({
  page,
}: Pick<PlaywrightTestArgs, 'page'>): Promise<void> => {
  const query = 'q=PCF+SPARKLETOTS+PRESCHOOL+%40+WOODLANDS&programme=infant&month=third_month&vacancy=Limited&language=tamil&spark=yes'
  await page.goto(`/?${query}`)
  const results = page.getByRole('list', { name: 'Centre search results' })
  await expect(results.getByRole('listitem')).toHaveCount(2)
  const requestPromise = page.waitForRequest((request: Request): boolean => new URL(request.url()).pathname === '/api/centres/618')
  await page.getByRole('link', { name: 'View details for PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 604 (CC)', exact: true }).click()
  await requestPromise
  await expect(page).toHaveURL(`/centres/618?${query}`)
  const main = page.getByRole('main')
  await expect(
    page.getByRole('heading', { level: 1, name: 'PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 604 (CC)', exact: true }),
  ).toBeVisible()
  await expect(main.getByText('Operator: PCF Sparkletots Preschool Limited', { exact: true })).toBeVisible()
  await expect(main.getByText('604,WOODLANDS DRIVE 42,#01-11,730604', { exact: true })).toBeVisible()
  await expect(main.getByText('Singapore 730604 · Centre code: ST0137', { exact: true })).toBeVisible()
  await expect(main.getByText('Second languages: Chinese · Malay · Tamil', { exact: true })).toBeVisible()
  await expect(main.getByText('SPARK certified', { exact: true })).toBeVisible()
  const hours = main.getByRole('region', { name: 'Operating hours', exact: true })
  await expect(hours.getByText('Weekdays', { exact: true })).toBeVisible()
  await expect(hours.getByText('07:00-19:00', { exact: true })).toBeVisible()
  await expect(hours.getByText('Saturday', { exact: true })).toBeVisible()
  await expect(hours.getByText('Not reported', { exact: true })).toBeVisible()
  await expect(hours.getByText('Extended operating hours', { exact: true })).toBeVisible()
  await expect(hours.getByText('No', { exact: true })).toBeVisible()
  await expect(
    hours.getByText(
      'Hours are as reported by ECDA. Contact the centre to confirm, including public holidays. Missing hours do not mean the centre is closed.',
      { exact: true },
    ),
  ).toBeVisible()
  const contacts = main.getByRole('region', { name: 'Contact the centre', exact: true })
  await expect(contacts.getByText('Phone', { exact: true })).toBeVisible()
  await expect(contacts.getByRole('link', { name: '63625530', exact: true })).toHaveAttribute('href', 'tel:63625530')
  await expect(contacts.getByText('Email', { exact: true })).toBeVisible()
  await expect(contacts.getByRole('link', { name: 'WS.CC.604@pcf.org.sg', exact: true })).toHaveAttribute(
    'href',
    'mailto:WS.CC.604@pcf.org.sg',
  )
  await expect(contacts.getByText('Website', { exact: true })).toBeVisible()
  const website = contacts.getByRole('link', { name: 'www.pcf.org.sg/sparkletots/', exact: true })
  await expect(website).toHaveAttribute('href', 'https://www.pcf.org.sg/sparkletots/')
  await expect(website).toHaveAttribute('target', '_blank')
  await expect(website).toHaveAttribute('rel', 'noreferrer')
  await expect(
    contacts.getByText(
      'These are the centre contact details reported by ECDA, not the separate LifeSG enquiry contacts. Contact the centre directly about enrolment and current vacancies.',
      { exact: true },
    ),
  ).toBeVisible()
  await expect(main.getByText('Source record updated: 2026-10-29', { exact: true })).toBeVisible()
  await expect(main.getByText(/^Snapshot retrieved/)).toContainText(/Snapshot retrieved \d{1,2} [A-Za-z]{3} \d{4}, \d{1,2}:\d{2} [ap]m SGT/)
  await expect(page.getByRole('link', { name: 'View source dataset', exact: true })).toHaveAttribute(
    'href',
    'https://data.gov.sg/datasets/d_696c994c50745b079b3684f0e90ffc53/view',
  )
  expect(await page.evaluate((): boolean => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 604 (CC)')
  await expect(contacts.getByRole('link', { name: '63625530', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Back to results', exact: true }).click()
  await expect(page).toHaveURL(`/?${query}`)
  await expect(results.getByRole('listitem')).toHaveCount(2)
  await expect(page.getByRole('combobox', { name: 'Programme', exact: true })).toHaveValue('infant')
  await expect(page.getByRole('combobox', { name: 'Month', exact: true })).toHaveValue('third_month')
  await expect(page.getByRole('combobox', { name: 'Vacancy status', exact: true })).toHaveValue('Limited')
  await expect(page.getByRole('combobox', { name: 'Second language', exact: true })).toHaveValue('tamil')
  await expect(page.getByRole('combobox', { name: 'SPARK certification', exact: true })).toHaveValue('yes')
})
