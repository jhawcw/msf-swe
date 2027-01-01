// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ComparisonToggle, ComparisonTray } from '~/components/centre-comparison-controls.tsx'
import type { CentreSummary, ComparisonSelection } from '~/types/index.ts'

const centre: CentreSummary = {
  id: 1,
  code: 'C1',
  name: 'Alpha Preschool',
  address: 'Woodlands',
  postalCode: '730604',
  languages: ['Chinese'],
  sparkCertified: true,
}
const selection: ComparisonSelection = {
  ids: [],
  valid: true,
  error: null,
  href: '/compare?q=Woodlands&compare=1%2C2',
  toggle: vi.fn<ComparisonSelection['toggle']>(),
  clear: vi.fn<ComparisonSelection['clear']>(),
}

beforeEach((): void => {
  vi.clearAllMocks()
})
afterEach((): void => {
  cleanup()
})

describe('#ComparisonToggle', (): void => {
  it('delegates adding and removing a centre and reflects the supplied selection', async (): Promise<void> => {
    const user = userEvent.setup()
    const view = render(<ComparisonToggle centre={centre} selection={selection} />)
    const checkbox = screen.getByRole('checkbox', { name: 'Compare Alpha Preschool' })
    expect(checkbox).not.toBeChecked()
    await user.click(screen.getByText('Add to comparison'))
    expect(selection.toggle).toHaveBeenCalledWith(1)

    view.rerender(<ComparisonToggle centre={centre} selection={{ ...selection, ids: [1] }} />)
    expect(checkbox).toBeChecked()
    await user.click(screen.getByText('Added to comparison'))
    expect(selection.toggle).toHaveBeenCalledTimes(2)
    expect(selection.toggle).toHaveBeenLastCalledWith(1)
  })

  it('prevents a fourth selection but still allows removing a selected centre at the cap', async (): Promise<void> => {
    const user = userEvent.setup()
    const view = render(<ComparisonToggle centre={centre} selection={{ ...selection, ids: [2, 3, 4] }} />)
    const checkbox = screen.getByRole('checkbox', { name: 'Compare Alpha Preschool' })
    expect(checkbox).toBeDisabled()
    await user.click(checkbox)
    expect(selection.toggle).not.toHaveBeenCalled()

    view.rerender(<ComparisonToggle centre={centre} selection={{ ...selection, ids: [1, 2, 3] }} />)
    expect(checkbox).toBeChecked()
    expect(checkbox).toBeEnabled()
    await user.click(checkbox)
    expect(selection.toggle).toHaveBeenCalledWith(1)
  })

  it('disables selection when the supplied selection is invalid', async (): Promise<void> => {
    const user = userEvent.setup()
    render(<ComparisonToggle centre={centre} selection={{ ...selection, valid: false }} />)
    const checkbox = screen.getByRole('checkbox', { name: 'Compare Alpha Preschool' })
    expect(checkbox).toBeDisabled()
    await user.click(checkbox)
    expect(selection.toggle).not.toHaveBeenCalled()
  })

  it('provides an accessible ID fallback when the centre name is not reported', async (): Promise<void> => {
    const user = userEvent.setup()
    render(<ComparisonToggle centre={{ ...centre, name: null }} selection={selection} />)
    await user.click(screen.getByRole('checkbox', { name: 'Compare centre 1' }))
    expect(selection.toggle).toHaveBeenCalledWith(1)
  })
})

describe('#ComparisonTray', (): void => {
  it('requires at least two centres and offers no clearing action for an empty selection', (): void => {
    const view = render(<ComparisonTray selection={selection} centres={[centre]} />)
    expect(screen.getByRole('button', { name: 'Compare centres' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Clear selection' })).not.toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Comparison selection' })).not.toBeInTheDocument()

    view.rerender(<ComparisonTray selection={{ ...selection, ids: [1] }} centres={[centre]} />)
    expect(screen.getByRole('button', { name: 'Compare centres' })).toBeDisabled()
    expect(screen.queryByRole('link', { name: 'Compare centres' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Clear selection' })).toBeEnabled()
  })

  it.each([{ ids: [1, 2] }, { ids: [1, 2, 3] }])(
    'offers the supplied comparison URL for valid selection $ids',
    ({ ids }: Pick<ComparisonSelection, 'ids'>): void => {
      render(<ComparisonTray selection={{ ...selection, ids }} centres={[centre]} />)
      expect(screen.getByRole('link', { name: 'Compare centres' })).toHaveAttribute('href', selection.href)
      expect(screen.queryByRole('button', { name: 'Compare centres' })).not.toBeInTheDocument()
      expect(screen.getByRole('complementary', { name: 'Selected centres for comparison' })).toHaveTextContent(
        `${ids.length} of 3 centres selected.`,
      )
    },
  )

  it('keeps ordered removal and clearing actions when comparison navigation is hidden', async (): Promise<void> => {
    const user = userEvent.setup()
    render(<ComparisonTray selection={{ ...selection, ids: [2, 1] }} centres={[centre]} showCompare={false} />)
    const list = screen.getByRole('list', { name: 'Comparison selection' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('Centre 2')
    expect(within(list).getAllByRole('listitem')[1]).toHaveTextContent('Alpha Preschool')
    expect(screen.queryByRole('link', { name: 'Compare centres' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Compare centres' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Remove Centre 2 from comparison' }))
    expect(selection.toggle).toHaveBeenLastCalledWith(2)
    await user.click(screen.getByRole('button', { name: 'Remove Alpha Preschool from comparison' }))
    expect(selection.toggle).toHaveBeenLastCalledWith(1)
    await user.click(screen.getByRole('button', { name: 'Clear selection' }))
    expect(selection.clear).toHaveBeenCalledOnce()
  })

  it.each([{ ids: [] }, { ids: [1, 2] }])(
    'announces invalid selection $ids, prevents comparison, and allows clearing it',
    async ({ ids }: Pick<ComparisonSelection, 'ids'>): Promise<void> => {
      const user = userEvent.setup()
      render(<ComparisonTray selection={{ ...selection, ids, valid: false, error: 'Invalid comparison selection.' }} centres={[centre]} />)
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid comparison selection.')
      expect(screen.getByRole('button', { name: 'Compare centres' })).toBeDisabled()
      expect(screen.queryByRole('link', { name: 'Compare centres' })).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Clear selection' }))
      expect(selection.clear).toHaveBeenCalledOnce()
    },
  )
})
