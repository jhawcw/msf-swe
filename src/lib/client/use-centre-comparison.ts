'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { startTransition, useOptimistic, useState } from 'react'
import { MAX_COMPARE_CENTRES } from '~/constants/index.ts'
import { comparisonSelectionSchema } from '~/schema/index.ts'
import type { ComparisonNotice, ComparisonSelection } from '~/types/index.ts'

export const useCentreComparison = (): ComparisonSelection => {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [raw, setOptimisticSelection] = useOptimistic(params.get('compare') ?? '')
  const parsed = comparisonSelectionSchema.safeParse(raw)
  const ids = parsed.success ? parsed.data : []
  const [notice, setNotice] = useState<ComparisonNotice | null>(null)
  const comparisonParams = new URLSearchParams(params.toString())
  if (raw) comparisonParams.set('compare', raw)
  else comparisonParams.delete('compare')

  const update = (nextIds: number[]): void => {
    if (!pathname) {
      setNotice({ selection: raw, message: 'Unable to update comparison on this page. Reload and try again.' })
      return
    }
    const next = new URLSearchParams(params.toString())
    if (nextIds.length > 0) next.set('compare', nextIds.join(','))
    else next.delete('compare')
    setNotice(null)
    startTransition((): void => {
      setOptimisticSelection(nextIds.join(','))
      router.replace(`${pathname}${next.size ? `?${next}` : ''}`, { scroll: false })
    })
  }

  const toggle = (id: number): void => {
    if (!parsed.success) {
      setNotice({ selection: raw, message: 'Clear the invalid selection before choosing centres.' })
      return
    }
    if (ids.includes(id)) {
      update(ids.filter((selected: number): boolean => selected !== id))
      return
    }
    if (ids.length >= MAX_COMPARE_CENTRES) {
      setNotice({ selection: raw, message: 'You can compare up to three centres. Remove a centre to add another.' })
      return
    }
    update([...ids, id])
  }

  return {
    ids,
    valid: parsed.success,
    error: !parsed.success
      ? 'Invalid comparison selection. Choose up to three distinct centre IDs, or clear the selection.'
      : notice?.selection === raw
        ? notice.message
        : null,
    href: `/compare${comparisonParams.size ? `?${comparisonParams}` : ''}`,
    toggle,
    clear: (): void => update([]),
  }
}
