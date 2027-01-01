// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AppRouterContext, type AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import { PathnameContext, SearchParamsContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime'
import * as swr from 'swr'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CentreSearch from '~/components/centre-search.tsx'
import type { CentresSearchResponse } from '~/types/index.ts'

const router: AppRouterInstance = {
  back: vi.fn<AppRouterInstance['back']>(),
  forward: vi.fn<AppRouterInstance['forward']>(),
  refresh: vi.fn<AppRouterInstance['refresh']>(),
  push: vi.fn<AppRouterInstance['push']>(),
  replace: vi.fn<AppRouterInstance['replace']>(),
  prefetch: vi.fn<AppRouterInstance['prefetch']>(),
  bfcacheId: 'test',
}

const result: CentresSearchResponse = {
  centres: [
    {
      id: 1,
      code: 'PT9123',
      name: 'Nurture Infant Pte Ltd',
      address: '715,EAST COAST ROAD,459067',
      postalCode: '459067',
      languages: ['Chinese', 'Malay'],
      sparkCertified: true,
    },
  ],
  total: 13,
  page: 2,
  pageSize: 12,
  totalPages: 2,
  retrievedAt: '2027-01-01T11:00:00.000Z',
  sourceUrl: 'https://data.gov.sg/datasets/d_696c994c50745b079b3684f0e90ffc53/view',
}

beforeEach((): void => {
  vi.clearAllMocks()
})

afterEach((): void => {
  cleanup()
  vi.restoreAllMocks()
})

describe('#CentreSearch', (): void => {
  it('adds and restores comparison selections without changing search, filters, or page', async (): Promise<void> => {
    vi.spyOn(swr, 'default').mockReturnValue({
      data: { ...result, centres: [result.centres[0], { ...result.centres[0], id: 2, name: 'Second Centre' }] },
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    })
    const user = userEvent.setup()
    const view = render(
      <AppRouterContext.Provider value={router}>
        <PathnameContext.Provider value='/'>
          <SearchParamsContext.Provider value={new URLSearchParams('q=Bedok&page=2&language=malay&spark=yes')}>
            <CentreSearch />
          </SearchParamsContext.Provider>
        </PathnameContext.Provider>
      </AppRouterContext.Provider>,
    )
    expect(screen.getByRole('button', { name: 'Compare centres' })).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: 'Compare Nurture Infant Pte Ltd' }))
    expect(router.replace).toHaveBeenLastCalledWith('/?q=Bedok&page=2&language=malay&spark=yes&compare=1', { scroll: false })
    view.rerender(
      <AppRouterContext.Provider value={router}>
        <PathnameContext.Provider value='/'>
          <SearchParamsContext.Provider value={new URLSearchParams('q=Bedok&page=2&language=malay&spark=yes&compare=1')}>
            <CentreSearch />
          </SearchParamsContext.Provider>
        </PathnameContext.Provider>
      </AppRouterContext.Provider>,
    )
    expect(screen.getByRole('checkbox', { name: 'Compare Nurture Infant Pte Ltd' })).toBeChecked()
    await user.click(screen.getByRole('checkbox', { name: 'Compare Second Centre' }))
    expect(router.replace).toHaveBeenLastCalledWith('/?q=Bedok&page=2&language=malay&spark=yes&compare=1%2C2', { scroll: false })
    view.rerender(
      <AppRouterContext.Provider value={router}>
        <PathnameContext.Provider value='/'>
          <SearchParamsContext.Provider value={new URLSearchParams('q=Bedok&page=2&language=malay&spark=yes&compare=1,2')}>
            <CentreSearch />
          </SearchParamsContext.Provider>
        </PathnameContext.Provider>
      </AppRouterContext.Provider>,
    )
    expect(screen.getByRole('link', { name: 'Compare centres' })).toHaveAttribute(
      'href',
      '/compare?q=Bedok&page=2&language=malay&spark=yes&compare=1%2C2',
    )
    await user.click(screen.getByRole('button', { name: 'Tampines' }))
    expect(router.push).toHaveBeenLastCalledWith('/?q=Tampines&language=malay&spark=yes&compare=1%2C2', { scroll: false })
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(router.push).toHaveBeenLastCalledWith('/?q=Bedok&compare=1%2C2', { scroll: false })
  })

  it('caps selection at three while allowing removal and clearing without resetting the search page', async (): Promise<void> => {
    vi.spyOn(swr, 'default').mockReturnValue({
      data: {
        ...result,
        centres: [
          result.centres[0],
          { ...result.centres[0], id: 2, name: 'Second Centre' },
          { ...result.centres[0], id: 3, name: 'Third Centre' },
          { ...result.centres[0], id: 4, name: 'Fourth Centre' },
        ],
      },
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    })
    const user = userEvent.setup()
    render(
      <AppRouterContext.Provider value={router}>
        <PathnameContext.Provider value='/'>
          <SearchParamsContext.Provider value={new URLSearchParams('q=Bedok&page=2&compare=1,2,3')}>
            <CentreSearch />
          </SearchParamsContext.Provider>
        </PathnameContext.Provider>
      </AppRouterContext.Provider>,
    )
    expect(screen.getByRole('checkbox', { name: 'Compare Fourth Centre' })).toBeDisabled()
    expect(screen.getByRole('checkbox', { name: 'Compare Nurture Infant Pte Ltd' })).toBeEnabled()
    expect(screen.getByText('3 of 3 centres selected. Remove a centre to add another.')).toBeVisible()
    await user.click(screen.getByRole('checkbox', { name: 'Compare Fourth Centre' }))
    expect(router.replace).not.toHaveBeenCalled()
    await user.click(screen.getByRole('checkbox', { name: 'Compare Nurture Infant Pte Ltd' }))
    expect(router.replace).toHaveBeenLastCalledWith('/?q=Bedok&page=2&compare=2%2C3', { scroll: false })
    await user.click(screen.getByRole('button', { name: 'Clear selection' }))
    expect(router.replace).toHaveBeenLastCalledWith('/?q=Bedok&page=2', { scroll: false })
  })
  it('restores independent preferences and preserves them across search, area pills, pagination, and programme changes', async (): Promise<void> => {
    const hook = vi.spyOn(swr, 'default').mockReturnValue({
      data: { ...result, centres: [{ ...result.centres[0], sparkCertified: false }] },
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    })
    const user = userEvent.setup()
    render(
      <AppRouterContext.Provider value={router}>
        <SearchParamsContext.Provider value={new URLSearchParams('q=Bedok&page=2&language=malay&spark=no')}>
          <CentreSearch />
        </SearchParamsContext.Provider>
      </AppRouterContext.Provider>,
    )
    expect(hook).toHaveBeenCalledWith('/api/centres?q=Bedok&page=2&language=malay&spark=no', expect.any(Function), expect.any(Object))
    expect(screen.getByRole('combobox', { name: 'Second language' })).toHaveValue('malay')
    expect(screen.getByRole('combobox', { name: 'SPARK certification' })).toHaveValue('no')
    expect(screen.getByRole('combobox', { name: 'Month' })).toBeDisabled()
    expect(screen.getByRole('listitem')).toHaveTextContent('Second languages: Chinese · Malay')
    expect(screen.getByRole('listitem')).toHaveTextContent('Not SPARK certified')
    expect(screen.getByRole('link', { name: 'View details for Nurture Infant Pte Ltd' })).toHaveAttribute(
      'href',
      '/centres/1?q=Bedok&page=2&language=malay&spark=no',
    )
    await user.selectOptions(screen.getByRole('combobox', { name: 'Second language' }), 'chinese')
    expect(router.push).toHaveBeenLastCalledWith('/?q=Bedok&language=chinese&spark=no', { scroll: false })
    await user.selectOptions(screen.getByRole('combobox', { name: 'SPARK certification' }), 'yes')
    expect(router.push).toHaveBeenLastCalledWith('/?q=Bedok&language=malay&spark=yes', { scroll: false })
    await user.click(screen.getByRole('button', { name: 'Previous' }))
    expect(router.push).toHaveBeenLastCalledWith('/?q=Bedok&language=malay&spark=no', { scroll: false })
    await user.click(screen.getByRole('button', { name: 'Tampines' }))
    expect(router.push).toHaveBeenLastCalledWith('/?q=Tampines&language=malay&spark=no', { scroll: false })
    await user.selectOptions(screen.getByRole('combobox', { name: 'Programme' }), 'infant')
    expect(router.push).toHaveBeenLastCalledWith('/?q=Bedok&programme=infant&language=malay&spark=no', { scroll: false })
    const input = screen.getByRole('searchbox', { name: 'Centre name, address, or postal code' })
    await user.clear(input)
    await user.type(input, 'Woodlands')
    await user.click(screen.getByRole('button', { name: 'Find centres' }))
    expect(router.push).toHaveBeenLastCalledWith('/?q=Woodlands&language=malay&spark=no', { scroll: false })
    await user.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(router.push).toHaveBeenLastCalledWith('/?language=malay&spark=no', { scroll: false })
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(router.push).toHaveBeenLastCalledWith('/?q=Bedok', { scroll: false })
  })

  it('clears dependent vacancy filters but keeps language and certification when deselecting a programme', async (): Promise<void> => {
    vi.spyOn(swr, 'default').mockReturnValue({
      data: result,
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    })
    const user = userEvent.setup()
    render(
      <AppRouterContext.Provider value={router}>
        <SearchParamsContext.Provider
          value={new URLSearchParams('q=Bedok&page=2&programme=infant&month=next_month&vacancy=Available&language=malay&spark=yes')}
        >
          <CentreSearch />
        </SearchParamsContext.Provider>
      </AppRouterContext.Provider>,
    )
    await user.selectOptions(screen.getByRole('combobox', { name: 'Programme' }), '')
    expect(router.push).toHaveBeenCalledWith('/?q=Bedok&language=malay&spark=yes', { scroll: false })
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(router.push).toHaveBeenLastCalledWith('/?q=Bedok', { scroll: false })
  })

  it('displays missing language and certification as not reported', (): void => {
    vi.spyOn(swr, 'default').mockReturnValue({
      data: { ...result, centres: [{ ...result.centres[0], languages: [], sparkCertified: null }] },
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    })
    render(
      <AppRouterContext.Provider value={router}>
        <SearchParamsContext.Provider value={new URLSearchParams()}>
          <CentreSearch />
        </SearchParamsContext.Provider>
      </AppRouterContext.Provider>,
    )
    expect(screen.getByRole('listitem')).toHaveTextContent('Second languages: Not reported')
    expect(screen.getByRole('listitem')).toHaveTextContent('SPARK status not reported')
    expect(screen.queryByText('Not SPARK certified', { selector: '.certification-badge' })).not.toBeInTheDocument()
  })

  it('enables dependent filters and resets pagination when selecting a programme', async (): Promise<void> => {
    vi.spyOn(swr, 'default').mockReturnValue({
      data: result,
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    })
    const user = userEvent.setup()
    render(
      <AppRouterContext.Provider value={router}>
        <SearchParamsContext.Provider value={new URLSearchParams('q=Bedok&page=2')}>
          <CentreSearch />
        </SearchParamsContext.Provider>
      </AppRouterContext.Provider>,
    )
    expect(screen.getByRole('combobox', { name: 'Month' })).toBeDisabled()
    expect(screen.getByRole('combobox', { name: 'Vacancy status' })).toBeDisabled()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Programme' }), 'infant')
    expect(router.push).toHaveBeenCalledWith('/?q=Bedok&programme=infant', { scroll: false })
  })

  it('restores filters, displays vacancy, and preserves filters across search and pagination', async (): Promise<void> => {
    const hook = vi.spyOn(swr, 'default').mockReturnValue({
      data: { ...result, centres: [{ ...result.centres[0], vacancy: 'Available' }] },
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    })
    const user = userEvent.setup()
    render(
      <AppRouterContext.Provider value={router}>
        <SearchParamsContext.Provider value={new URLSearchParams('q=Bedok&page=2&programme=infant&month=next_month&vacancy=Available')}>
          <CentreSearch />
        </SearchParamsContext.Provider>
      </AppRouterContext.Provider>,
    )
    expect(hook).toHaveBeenCalledWith(
      '/api/centres?q=Bedok&page=2&programme=infant&month=next_month&vacancy=Available',
      expect.any(Function),
      expect.any(Object),
    )
    expect(screen.getByRole('combobox', { name: 'Programme' })).toHaveValue('infant')
    expect(screen.getByRole('combobox', { name: 'Month' })).toHaveValue('next_month')
    expect(screen.getByRole('combobox', { name: 'Vacancy status' })).toHaveValue('Available')
    expect(screen.getByRole('listitem')).toHaveTextContent('Available')
    expect(screen.getByRole('listitem')).toHaveTextContent('Infant care · Next month')
    await user.click(screen.getByRole('button', { name: 'Previous' }))
    expect(router.push).toHaveBeenLastCalledWith('/?q=Bedok&programme=infant&month=next_month&vacancy=Available', { scroll: false })
    await user.selectOptions(screen.getByRole('combobox', { name: 'Month' }), 'third_month')
    expect(router.push).toHaveBeenLastCalledWith('/?q=Bedok&programme=infant&month=third_month&vacancy=Available', { scroll: false })
    await user.selectOptions(screen.getByRole('combobox', { name: 'Vacancy status' }), 'Limited')
    expect(router.push).toHaveBeenLastCalledWith('/?q=Bedok&programme=infant&month=next_month&vacancy=Limited', { scroll: false })
    const input = screen.getByRole('searchbox', { name: 'Centre name, address, or postal code' })
    await user.clear(input)
    await user.type(input, 'Woodlands')
    await user.click(screen.getByRole('button', { name: 'Find centres' }))
    expect(router.push).toHaveBeenLastCalledWith('/?q=Woodlands&programme=infant&month=next_month&vacancy=Available', { scroll: false })
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(router.push).toHaveBeenLastCalledWith('/?q=Bedok', { scroll: false })
    await user.selectOptions(screen.getByRole('combobox', { name: 'Programme' }), '')
    expect(router.push).toHaveBeenLastCalledWith('/?q=Bedok', { scroll: false })
  })

  it('uses URL state, renders returned results, and submits a trimmed search on page one', async (): Promise<void> => {
    const hook = vi.spyOn(swr, 'default').mockReturnValue({
      data: result,
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    })
    const user = userEvent.setup()
    render(
      <AppRouterContext.Provider value={router}>
        <SearchParamsContext.Provider value={new URLSearchParams('q=Bedok&page=2')}>
          <CentreSearch />
        </SearchParamsContext.Provider>
      </AppRouterContext.Provider>,
    )

    expect(hook).toHaveBeenCalledWith('/api/centres?q=Bedok&page=2', expect.any(Function), expect.any(Object))
    expect(screen.getByRole('heading', { name: 'Nurture Infant Pte Ltd' })).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent('13 centres found · Showing 13–13')
    expect(screen.getByText('715,EAST COAST ROAD,459067')).toBeVisible()
    expect(screen.getByText('Singapore 459067')).toBeVisible()
    expect(screen.getByText('PT9123')).toBeVisible()
    const input = screen.getByRole('searchbox', { name: 'Centre name, address, or postal code' })
    expect(input).toHaveValue('Bedok')
    await user.clear(input)
    await user.type(input, '  Nurture Infant  ')
    await user.click(screen.getByRole('button', { name: 'Find centres' }))
    expect(router.push).toHaveBeenCalledWith('/?q=Nurture+Infant', { scroll: false })
  })

  it('navigates pages, clears the search, and searches example areas from page one', async (): Promise<void> => {
    vi.spyOn(swr, 'default').mockReturnValue({
      data: result,
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    })
    const user = userEvent.setup()
    render(
      <AppRouterContext.Provider value={router}>
        <SearchParamsContext.Provider value={new URLSearchParams('q=Bedok&page=2')}>
          <CentreSearch />
        </SearchParamsContext.Provider>
      </AppRouterContext.Provider>,
    )

    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Previous' }))
    expect(router.push).toHaveBeenLastCalledWith('/?q=Bedok', { scroll: false })
    await user.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(router.push).toHaveBeenLastCalledWith('/', { scroll: false })
    await user.click(screen.getByRole('button', { name: 'Tampines' }))
    expect(router.push).toHaveBeenLastCalledWith('/?q=Tampines', { scroll: false })
  })

  it('shows an accessible loading state when SWR is loading', (): void => {
    vi.spyOn(swr, 'default').mockReturnValue({
      data: undefined,
      error: undefined,
      isLoading: true,
      isValidating: true,
      mutate: vi.fn(),
    })
    render(
      <AppRouterContext.Provider value={router}>
        <SearchParamsContext.Provider value={new URLSearchParams()}>
          <CentreSearch />
        </SearchParamsContext.Provider>
      </AppRouterContext.Provider>,
    )

    expect(screen.getByRole('status')).toHaveTextContent('Finding centres…')
    expect(screen.getByLabelText('Loading centres')).toHaveAttribute('aria-busy', 'true')
    expect(screen.queryByRole('list', { name: 'Centre search results' })).not.toBeInTheDocument()
  })

  it('shows empty results and lets the user return to all centres', async (): Promise<void> => {
    vi.spyOn(swr, 'default').mockReturnValue({
      data: { ...result, centres: [], total: 0, page: 1, totalPages: 0 },
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    })
    const user = userEvent.setup()
    render(
      <AppRouterContext.Provider value={router}>
        <SearchParamsContext.Provider value={new URLSearchParams('q=Unknown&language=tamil&spark=yes')}>
          <CentreSearch />
        </SearchParamsContext.Provider>
      </AppRouterContext.Provider>,
    )

    expect(screen.getByRole('heading', { name: 'No centres found just yet' })).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent('0 centres found')
    expect(screen.getByText('Try a shorter centre name, a nearby street, or check the postal code.')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Explore all centres' }))
    expect(router.push).toHaveBeenCalledWith('/', { scroll: false })
  })

  it('hides stale results on error, retries, and renders the next successful state', async (): Promise<void> => {
    const mutate = vi.fn().mockResolvedValue(undefined)
    const hook = vi.spyOn(swr, 'default').mockReturnValue({
      data: result,
      error: new Error('Centre data is temporarily unavailable. Please try again shortly.'),
      isLoading: false,
      isValidating: false,
      mutate,
    })
    const user = userEvent.setup()
    const view = render(
      <AppRouterContext.Provider value={router}>
        <SearchParamsContext.Provider value={new URLSearchParams()}>
          <CentreSearch />
        </SearchParamsContext.Provider>
      </AppRouterContext.Provider>,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Centre data is temporarily unavailable. Please try again shortly.')
    expect(screen.queryByRole('list', { name: 'Centre search results' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Snapshot retrieved/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(mutate).toHaveBeenCalledExactlyOnceWith()
    hook.mockReturnValue({
      data: { ...result, page: 1, total: 1, totalPages: 1 },
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate,
    })
    view.rerender(
      <AppRouterContext.Provider value={router}>
        <SearchParamsContext.Provider value={new URLSearchParams()}>
          <CentreSearch />
        </SearchParamsContext.Provider>
      </AppRouterContext.Provider>,
    )
    expect(screen.getByRole('heading', { name: 'Nurture Infant Pte Ltd' })).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent('1 centre found · Showing 1–1')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('resets an invalid search URL from the error state', async (): Promise<void> => {
    vi.spyOn(swr, 'default').mockReturnValue({
      data: undefined,
      error: new Error('Enter a search of up to 120 characters and a page number between 1 and 1,000,000.'),
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    })
    const user = userEvent.setup()
    render(
      <AppRouterContext.Provider value={router}>
        <SearchParamsContext.Provider value={new URLSearchParams('q=Bedok&page=0')}>
          <CentreSearch />
        </SearchParamsContext.Provider>
      </AppRouterContext.Provider>,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Enter a search of up to 120 characters and a page number between 1 and 1,000,000.')
    await user.click(screen.getByRole('button', { name: 'Reset search' }))
    expect(router.push).toHaveBeenCalledWith('/', { scroll: false })
  })
})
