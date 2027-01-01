// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PathParamsContext, SearchParamsContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime'
import * as swr from 'swr'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CentreDetails from '~/components/centre-details.tsx'
import { DATASET_URL } from '~/constants/index.ts'
import type { CentreDetailsResponse } from '~/types/index.ts'

const details: CentreDetailsResponse = {
  centre: {
    id: 618,
    code: 'ST0137',
    name: 'PCF SPARKLETOTS PRESCHOOL @ WOODLANDS BLK 604 (CC)',
    address: '604,WOODLANDS DRIVE 42,#01-11,730604',
    postalCode: '730604',
    operator: 'PCF Sparkletots Preschool Limited',
    languages: ['Chinese', 'Malay', 'Tamil'],
    sparkCertified: true,
    weekdayHours: '07:00-19:00',
    saturdayHours: null,
    extendedHours: 'No',
    phone: '63625530',
    phoneHref: 'tel:63625530',
    email: 'WS.CC.604@pcf.org.sg',
    emailHref: 'mailto:WS.CC.604@pcf.org.sg',
    website: 'www.pcf.org.sg/sparkletots/',
    websiteHref: 'https://www.pcf.org.sg/sparkletots/',
    lastUpdated: '2026-10-29',
  },
  retrievedAt: '2027-01-01T11:00:00.000Z',
  sourceUrl: DATASET_URL,
}

afterEach((): void => {
  cleanup()
  vi.restoreAllMocks()
})

describe('#CentreDetails', (): void => {
  it('fetches by ID, renders reported hours and contact actions, and preserves search state in the back link', (): void => {
    const hook = vi.spyOn(swr, 'default').mockReturnValue({
      data: details,
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    })
    render(
      <PathParamsContext.Provider value={{ id: '618' }}>
        <SearchParamsContext.Provider value={new URLSearchParams('q=Woodlands&language=tamil&spark=yes')}>
          <CentreDetails />
        </SearchParamsContext.Provider>
      </PathParamsContext.Provider>,
    )
    expect(hook).toHaveBeenCalledWith('/api/centres/618', expect.any(Function), {
      shouldRetryOnError: false,
      revalidateOnFocus: false,
    })
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(details.centre.name ?? '')
    expect(screen.getByText('Operator: PCF Sparkletots Preschool Limited')).toBeVisible()
    const hours = screen.getByRole('region', { name: 'Operating hours' })
    expect(hours).toHaveTextContent(/Weekdays\s*07:00-19:00/)
    expect(hours).toHaveTextContent(/Saturday\s*Not reported/)
    expect(hours).toHaveTextContent(/Extended operating hours\s*No/)
    expect(screen.getByRole('link', { name: '63625530' })).toHaveAttribute('href', 'tel:63625530')
    expect(screen.getByRole('link', { name: 'WS.CC.604@pcf.org.sg' })).toHaveAttribute('href', 'mailto:WS.CC.604@pcf.org.sg')
    const website = screen.getByRole('link', { name: 'www.pcf.org.sg/sparkletots/' })
    expect(website).toHaveAttribute('href', 'https://www.pcf.org.sg/sparkletots/')
    expect(website).toHaveAttribute('target', '_blank')
    expect(website).toHaveAttribute('rel', 'noreferrer')
    expect(screen.getByRole('link', { name: 'Back to results' })).toHaveAttribute('href', '/?q=Woodlands&language=tamil&spark=yes')
    expect(screen.getByRole('link', { name: 'View source dataset' })).toHaveAttribute('href', DATASET_URL)
    expect(screen.getByText('Source record updated: 2026-10-29')).toBeVisible()
  })

  it('shows loading while keeping a way back to results', (): void => {
    vi.spyOn(swr, 'default').mockReturnValue({
      data: undefined,
      error: undefined,
      isLoading: true,
      isValidating: true,
      mutate: vi.fn(),
    })
    render(
      <PathParamsContext.Provider value={{ id: '618' }}>
        <SearchParamsContext.Provider value={new URLSearchParams()}>
          <CentreDetails />
        </SearchParamsContext.Provider>
      </PathParamsContext.Provider>,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Loading centre details…')
    expect(screen.getByRole('link', { name: 'Back to results' })).toHaveAttribute('href', '/')
    expect(screen.queryByRole('region', { name: 'Contact the centre' })).not.toBeInTheDocument()
  })

  it.each<[number, string]>([
    [404, 'Centre not found'],
    [400, 'Invalid centre link'],
  ])('shows a recoverable link error for status %s', (status: number, title: string): void => {
    vi.spyOn(swr, 'default').mockReturnValue({
      data: undefined,
      error: Object.assign(new Error('Example link error'), { status }),
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    })
    render(
      <PathParamsContext.Provider value={{ id: '999999' }}>
        <SearchParamsContext.Provider value={new URLSearchParams('q=Woodlands')}>
          <CentreDetails />
        </SearchParamsContext.Provider>
      </PathParamsContext.Provider>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Example link error')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(title)
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to results' })).toHaveAttribute('href', '/?q=Woodlands')
  })

  it('hides stale details on a network error and retries the request', async (): Promise<void> => {
    const mutate = vi.fn().mockResolvedValue(undefined)
    vi.spyOn(swr, 'default').mockReturnValue({
      data: details,
      error: new TypeError('Network unavailable'),
      isLoading: false,
      isValidating: false,
      mutate,
    })
    const user = userEvent.setup()
    render(
      <PathParamsContext.Provider value={{ id: '618' }}>
        <SearchParamsContext.Provider value={new URLSearchParams()}>
          <CentreDetails />
        </SearchParamsContext.Provider>
      </PathParamsContext.Provider>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Network unavailable')
    expect(screen.queryByRole('region', { name: 'Operating hours' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Snapshot retrieved/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(mutate).toHaveBeenCalledExactlyOnceWith()
  })

  it('keeps unknown hours explicit and shows invalid contact text without clickable actions', (): void => {
    vi.spyOn(swr, 'default').mockReturnValue({
      data: {
        ...details,
        centre: {
          ...details.centre,
          weekdayHours: null,
          saturdayHours: null,
          extendedHours: null,
          phone: 'invalid phone',
          phoneHref: null,
          email: 'invalid email',
          emailHref: null,
          website: 'javascript:alert(1)',
          websiteHref: null,
        },
      },
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    })
    render(
      <PathParamsContext.Provider value={{ id: '618' }}>
        <SearchParamsContext.Provider value={new URLSearchParams()}>
          <CentreDetails />
        </SearchParamsContext.Provider>
      </PathParamsContext.Provider>,
    )
    const hours = screen.getByRole('region', { name: 'Operating hours' })
    expect(hours).toHaveTextContent(/Weekdays\s*Not reported/)
    expect(hours).toHaveTextContent(/Saturday\s*Not reported/)
    const contacts = screen.getByRole('region', { name: 'Contact the centre' })
    expect(within(contacts).queryAllByRole('link')).toHaveLength(0)
    expect(contacts).toHaveTextContent('invalid phone')
    expect(contacts).toHaveTextContent('invalid email')
    expect(contacts).toHaveTextContent('javascript:alert(1)')
    expect(contacts).toHaveTextContent('Call link unavailable: number format could not be verified.')
    expect(contacts).toHaveTextContent('Email link unavailable: address format could not be verified.')
    expect(contacts).toHaveTextContent('Website link unavailable: address format could not be verified.')
  })
})
