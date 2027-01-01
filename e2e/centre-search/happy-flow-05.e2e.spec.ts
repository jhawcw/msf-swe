import { expect, test, type PlaywrightTestArgs, type Request } from '@playwright/test'

test('a parent matches second language and SPARK preferences alongside vacancy filters', async ({
  page,
}: Pick<PlaywrightTestArgs, 'page'>): Promise<void> => {
  await page.goto('/?q=PCF+SPARKLETOTS+PRESCHOOL+%40+WOODLANDS&page=2')
  const results = page.getByRole('list', { name: 'Centre search results' })
  const centre = results.getByRole('listitem').filter({
    has: page.getByRole('heading', { name: 'PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 604 (CC)', exact: true }),
  })
  await expect(results.getByRole('listitem')).toHaveCount(7)
  await expect(page.getByRole('heading', { name: 'PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 853 (CC)', exact: true })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Second language', exact: true })).toBeEnabled()
  await expect(page.getByRole('combobox', { name: 'SPARK certification', exact: true })).toBeEnabled()
  await expect(page.getByRole('combobox', { name: 'Month', exact: true })).toBeDisabled()
  await expect(
    page.getByText(
      'Languages are reported second languages. Other languages groups entries labelled Others by the source. Missing SPARK status is not treated as uncertified.',
      { exact: true },
    ),
  ).toBeVisible()

  await page.getByRole('combobox', { name: 'Second language', exact: true }).selectOption('tamil')
  await expect(page).toHaveURL('/?q=PCF+SPARKLETOTS+PRESCHOOL+%40+WOODLANDS&language=tamil')
  await expect(results.getByRole('listitem')).toHaveCount(4)
  await expect(page.getByRole('heading', { name: 'PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 853 (CC)', exact: true })).toHaveCount(0)
  await expect(centre).toContainText('Second languages: Chinese · Malay · Tamil')
  await page.getByRole('combobox', { name: 'SPARK certification', exact: true }).selectOption('no')
  await expect(page).toHaveURL(/language=tamil&spark=no$/)
  await expect(page.getByRole('heading', { name: 'No centres found just yet', exact: true })).toBeVisible()
  await expect(page.getByRole('status')).toContainText('0 centres found')
  await page.getByRole('combobox', { name: 'SPARK certification', exact: true }).selectOption('yes')
  await expect(page).toHaveURL(/language=tamil&spark=yes$/)
  await expect(results.getByRole('listitem')).toHaveCount(4)
  await expect(results.locator('.certification-badge')).toHaveText([
    'SPARK certified',
    'SPARK certified',
    'SPARK certified',
    'SPARK certified',
  ])

  await page.getByRole('combobox', { name: 'Programme', exact: true }).selectOption('infant')
  await expect(page).toHaveURL(/programme=infant&language=tamil&spark=yes$/)
  await page.getByRole('combobox', { name: 'Month', exact: true }).selectOption('third_month')
  await expect(page).toHaveURL(/programme=infant&month=third_month&language=tamil&spark=yes$/)
  const requestPromise = page.waitForRequest(
    (request: Request): boolean =>
      new URL(request.url()).pathname === '/api/centres' && new URL(request.url()).searchParams.get('vacancy') === 'Limited',
  )
  await page.getByRole('combobox', { name: 'Vacancy status', exact: true }).selectOption('Limited')
  const request = await requestPromise
  const params = new URL(request.url()).searchParams
  expect(params.get('q')).toBe('PCF SPARKLETOTS PRESCHOOL @ WOODLANDS')
  expect(params.get('programme')).toBe('infant')
  expect(params.get('month')).toBe('third_month')
  expect(params.get('vacancy')).toBe('Limited')
  expect(params.get('language')).toBe('tamil')
  expect(params.get('spark')).toBe('yes')
  expect(params.get('page')).toBe('1')
  await expect(page).toHaveURL(/programme=infant&month=third_month&vacancy=Limited&language=tamil&spark=yes$/)
  await expect(results.getByRole('listitem')).toHaveCount(2)
  await expect(results.locator('.vacancy-badge')).toHaveText(['Limited', 'Limited'])
  await expect(centre).toContainText('604,WOODLANDS DRIVE 42,#01-11,730604')
  await expect(centre).toContainText('Singapore 730604')
  await expect(centre).toContainText('Second languages: Chinese · Malay · Tamil')
  await expect(centre.getByText('SPARK certified', { exact: true })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Programme', exact: true })).toHaveValue('infant')
  await expect(page.getByRole('combobox', { name: 'Month', exact: true })).toHaveValue('third_month')
  await expect(page.getByRole('combobox', { name: 'Vacancy status', exact: true })).toHaveValue('Limited')
  await expect(page.getByRole('combobox', { name: 'Second language', exact: true })).toHaveValue('tamil')
  await expect(page.getByRole('combobox', { name: 'SPARK certification', exact: true })).toHaveValue('yes')
  await expect(results.getByRole('listitem')).toHaveCount(2)
  expect(await page.evaluate((): boolean => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.getByRole('button', { name: 'Woodlands', exact: true }).click()
  await expect(page).toHaveURL('/?q=Woodlands&programme=infant&month=third_month&vacancy=Limited&language=tamil&spark=yes')
  await expect(centre).toBeVisible()
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click()
  await expect(page).toHaveURL('/?q=Woodlands')
  await expect(page.getByRole('combobox', { name: 'Programme', exact: true })).toHaveValue('')
  await expect(page.getByRole('combobox', { name: 'Second language', exact: true })).toHaveValue('')
  await expect(page.getByRole('combobox', { name: 'SPARK certification', exact: true })).toHaveValue('')
  await expect(page.getByRole('combobox', { name: 'Month', exact: true })).toBeDisabled()
  await expect(results.getByRole('listitem')).toHaveCount(12)
})
