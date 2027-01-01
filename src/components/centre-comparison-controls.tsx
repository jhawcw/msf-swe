'use client'

import { X } from 'lucide-react'
import Link from 'next/link'
import type { ReactElement } from 'react'
import { MAX_COMPARE_CENTRES } from '~/constants/index.ts'
import type { CentreSummary, ComparisonToggleProps, ComparisonTrayProps } from '~/types/index.ts'

export const ComparisonToggle = ({ centre, selection }: ComparisonToggleProps): ReactElement => {
  const checked = selection.ids.includes(centre.id)
  const disabled = !selection.valid || (!checked && selection.ids.length >= MAX_COMPARE_CENTRES)
  return (
    <label className={`comparison-toggle${disabled ? ' comparison-toggle-disabled' : ''}`}>
      <input
        type='checkbox'
        checked={checked}
        disabled={disabled}
        aria-label={`Compare ${centre.name ?? `centre ${centre.id}`}`}
        onChange={(): void => selection.toggle(centre.id)}
      />
      {checked ? 'Added to comparison' : 'Add to comparison'}
    </label>
  )
}

export const ComparisonTray = ({ selection, centres, showCompare = true }: ComparisonTrayProps): ReactElement => (
  <aside className='comparison-tray' aria-label='Selected centres for comparison'>
    <div className='comparison-tray-content'>
      <h2>Your shortlist</h2>
      <p aria-live='polite'>
        {selection.ids.length} of {MAX_COMPARE_CENTRES} centres selected.
        {selection.ids.length === MAX_COMPARE_CENTRES
          ? ' Remove a centre to add another.'
          : ' Select two or three centre cards to compare.'}
      </p>
      {selection.error && (
        <p className='comparison-error' role='alert'>
          {selection.error}
        </p>
      )}
      {selection.ids.length > 0 && (
        <ul className='comparison-chips' aria-label='Comparison selection'>
          {selection.ids.map((id: number): ReactElement => {
            const name = centres.find((centre: CentreSummary): boolean => centre.id === id)?.name ?? `Centre ${id}`
            return (
              <li key={id}>
                <span>{name}</span>
                <button type='button' aria-label={`Remove ${name} from comparison`} onClick={(): void => selection.toggle(id)}>
                  <X size={16} aria-hidden='true' />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
    <div className='comparison-tray-actions'>
      {showCompare &&
        (selection.valid && selection.ids.length >= 2 ? (
          <Link className='button button-primary' href={selection.href}>
            Compare centres
          </Link>
        ) : (
          <button className='button button-primary' type='button' disabled>
            Compare centres
          </button>
        ))}
      {(selection.ids.length > 0 || !selection.valid) && (
        <button className='text-button' type='button' onClick={selection.clear}>
          Clear selection
        </button>
      )}
    </div>
  </aside>
)
