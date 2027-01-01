// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AppRouterContext, type AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import { PathnameContext, SearchParamsContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime'
import * as swr from 'swr'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CentreComparison from '~/components/centre-comparison.tsx'
import { DATASET_URL } from '~/constants/index.ts'
import type { CentreDetails, CentresComparisonResponse } from '~/types/index.ts'

const router: AppRouterInstance = {
  back: vi.fn<AppRouterInstance['back']>(),
  forward: vi.fn<AppRouterInstance['forward']>(),
  refresh: vi.fn<AppRouterInstance['refresh']>(),
  push: vi.fn<AppRouterInstance['push']>(),
  replace: vi.fn<AppRouterInstance['replace']>(),
  prefetch: vi.fn<AppRouterInstance['prefetch']>(),
  bfcacheId: 'test',
}
const centre: CentreDetails = {
  id: 1,
  code: 'C1',
  name: 'Alpha Preschool',
  address: 'Woodlands',
  postalCode: '730604',
  operator: 'Example Operator',
  languages: ['Chinese', 'Malay'],
  sparkCertified: true,
  weekdayHours: '07:00-19:00',
  saturdayHours: null,
  extendedHours: 'No',
  phone: '61234567',
  phoneHref: 'tel:61234567',
  email: null,
  emailHref: null,
  website: 'www.example.com',
  websiteHref: 'https://www.example.com',
  lastUpdated: '2026-10-29',
}
const comparison: CentresComparisonResponse = {
  centres: [
    centre,
    {
      ...centre,
      id: 2,
      code: 'C2',
      name: 'Beta Preschool',
      languages: ['Malay', 'Chinese'],
      sparkCertified: false,
      phone: '61234568',
      phoneHref: 'tel:61234568',
    },
  ],
  retrievedAt: '2027-01-01T11:00:00.000Z',
  sourceUrl: DATASET_URL,
}

beforeEach((): void => {
  vi.clearAllMocks()
})
afterEach((): void => {
  cleanup()
  vi.restoreAllMocks()
})

describe('#CentreComparison', (): void => {
  it('renders requested centres, highlights differences, normalizes language order, and preserves return/detail links', (): void => {
    const hook = vi.spyOn(swr, 'default').mockReturnValue({
      data: comparison,
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    })
    render(
      <AppRouterContext.Provider value={router}>
        <PathnameContext.Provider value='/compare'>
          <SearchParamsContext.Provider value={new URLSearchParams('q=Woodlands&page=2&compare=1,2')}>
            <CentreComparison />
          </SearchParamsContext.Provider>
        </PathnameContext.Provider>
      </AppRouterContext.Provider>,
    )
    expect(hook).toHaveBeenCalledWith('/api/centres/compare?ids=1%2C2', expect.any(Function), expect.any(Object))
    const table = screen.getByRole('table', { name: 'Centre information and differences' })
    expect(within(table).getAllByRole('columnheader')).toHaveLength(3)
    expect(within(table).getByRole('row', { name: /^Second languages/ })).not.toHaveClass('comparison-different')
    expect(within(table).getByRole('row', { name: /^Weekday hours/ })).not.toHaveClass('comparison-different')
    expect(within(table).getByRole('row', { name: /^SPARK certification/ })).toHaveClass('comparison-different')
    expect(within(table).getByRole('row', { name: /^SPARK certification/ })).toHaveTextContent('SPARK certified')
    expect(within(table).getByRole('row', { name: /^SPARK certification/ })).toHaveTextContent('Not SPARK certified')
    expect(within(table).getByRole('row', { name: /^Saturday hours/ })).toHaveTextContent('Not reported')
    expect(within(table).getByRole('link', { name: '61234567' })).toHaveAttribute('href', 'tel:61234567')
    expect(within(table).getByRole('link', { name: 'Alpha Preschool' })).toHaveAttribute(
      'href',
      '/centres/1?q=Woodlands&page=2&compare=1%2C2',
    )
    expect(screen.getByRole('link', { name: 'Back to results' })).toHaveAttribute('href', '/?q=Woodlands&page=2&compare=1%2C2')
  })

  it.each(['', '1', '1,1', '1,2,3,4'])('does not fetch an incomplete or invalid selection: %s', (ids: string): void => {
    const hook = vi.spyOn(swr, 'default').mockReturnValue({
      data: undefined,
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    })
    render(
      <AppRouterContext.Provider value={router}>
        <PathnameContext.Provider value='/compare'>
          <SearchParamsContext.Provider value={new URLSearchParams(`q=Woodlands&compare=${ids}`)}>
            <CentreComparison />
          </SearchParamsContext.Provider>
        </PathnameContext.Provider>
      </AppRouterContext.Provider>,
    )
    expect(hook).toHaveBeenCalledWith(null, expect.any(Function), expect.any(Object))
    expect(screen.getByRole('heading', { name: 'Select two or three centres' })).toBeVisible()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to results' })).toHaveAttribute(
      'href',
      `/?q=Woodlands&compare=${encodeURIComponent(ids)}`,
    )
  })

  it('clears a malformed selection without discarding search state', async (): Promise<void> => {
    vi.spyOn(swr, 'default').mockReturnValue({
      data: undefined,
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    })
    const user = userEvent.setup()
    render(
      <AppRouterContext.Provider value={router}>
        <PathnameContext.Provider value='/compare'>
          <SearchParamsContext.Provider value={new URLSearchParams('q=Woodlands&compare=1,2,3,4')}>
            <CentreComparison />
          </SearchParamsContext.Provider>
        </PathnameContext.Provider>
      </AppRouterContext.Provider>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid comparison selection.')
    await user.click(screen.getByRole('button', { name: 'Clear selection' }))
    expect(router.replace).toHaveBeenCalledWith('/compare?q=Woodlands', { scroll: false })
  })

  it('shows loading while valid selections are fetched', (): void => {
    vi.spyOn(swr, 'default').mockReturnValue({
      data: undefined,
      error: undefined,
      isLoading: true,
      isValidating: true,
      mutate: vi.fn(),
    })
    render(
      <AppRouterContext.Provider value={router}>
        <PathnameContext.Provider value='/compare'>
          <SearchParamsContext.Provider value={new URLSearchParams('compare=1,2')}>
            <CentreComparison />
          </SearchParamsContext.Provider>
        </PathnameContext.Provider>
      </AppRouterContext.Provider>,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Loading centre comparison…')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('hides stale comparisons and lets the user remove an unavailable centre', async (): Promise<void> => {
    vi.spyOn(swr, 'default').mockReturnValue({
      data: comparison,
      error: Object.assign(new Error('Centre 2 is no longer listed.'), { status: 404 }),
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    })
    const user = userEvent.setup()
    render(
      <AppRouterContext.Provider value={router}>
        <PathnameContext.Provider value='/compare'>
          <SearchParamsContext.Provider value={new URLSearchParams('q=Woodlands&compare=1,2')}>
            <CentreComparison />
          </SearchParamsContext.Provider>
        </PathnameContext.Provider>
      </AppRouterContext.Provider>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Centre 2 is no longer listed.')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remove Centre 2 from comparison' }))
    expect(router.replace).toHaveBeenCalledWith('/compare?q=Woodlands&compare=1', { scroll: false })
  })

  it('offers retry for transport failures without rendering stale data', async (): Promise<void> => {
    const mutate = vi.fn().mockResolvedValue(undefined)
    vi.spyOn(swr, 'default').mockReturnValue({
      data: comparison,
      error: new TypeError('Network unavailable'),
      isLoading: false,
      isValidating: false,
      mutate,
    })
    const user = userEvent.setup()
    render(
      <AppRouterContext.Provider value={router}>
        <PathnameContext.Provider value='/compare'>
          <SearchParamsContext.Provider value={new URLSearchParams('compare=1,2')}>
            <CentreComparison />
          </SearchParamsContext.Provider>
        </PathnameContext.Provider>
      </AppRouterContext.Provider>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Network unavailable')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(mutate).toHaveBeenCalledExactlyOnceWith()
  })
})
