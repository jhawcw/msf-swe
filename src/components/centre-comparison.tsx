'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import type { ReactElement } from 'react'
import useSWR from 'swr'
import { ComparisonTray } from '~/components/centre-comparison-controls.tsx'
import { COMPARISON_FIELDS, SPARK_LABELS } from '~/constants/index.ts'
import { fetchCentresComparison } from '~/lib/client/centres.ts'
import { useCentreComparison } from '~/lib/client/use-centre-comparison.ts'
import type { ApiRequestError, CentreDetails, CentresComparisonResponse, ComparisonField, ComparisonFieldOption } from '~/types/index.ts'

const getComparisonValue = (centre: CentreDetails, field: ComparisonField): string => {
  if (field === 'languages') {
    return centre.languages.length > 0
      ? [...centre.languages]
          .sort((a: string, b: string): number => a.toLocaleLowerCase('en-SG').localeCompare(b.toLocaleLowerCase('en-SG'), 'en-SG'))
          .join(' · ')
      : 'Not reported'
  }
  if (field === 'sparkCertified') {
    return centre.sparkCertified === null ? 'Not reported' : centre.sparkCertified ? SPARK_LABELS.yes : SPARK_LABELS.no
  }
  return centre[field] ?? 'Not reported'
}

const CentreComparison = (): ReactElement => {
  const params = useSearchParams()
  const selection = useCentreComparison()
  const ready = selection.valid && selection.ids.length >= 2
  const apiParams = new URLSearchParams({ ids: selection.ids.join(',') })
  const { data, error, isLoading, mutate } = useSWR<CentresComparisonResponse, ApiRequestError>(
    ready ? `/api/centres/compare?${apiParams}` : null,
    fetchCentresComparison,
    { shouldRetryOnError: false, revalidateOnFocus: false },
  )
  return (
    <main id='main-content' className='container details-page'>
      <Link className='details-back' href={params.size ? `/?${params}` : '/'}>
        <ArrowLeft size={18} aria-hidden='true' /> Back to results
      </Link>
      <header className='details-heading'>
        <span className='section-kicker'>Make differences clear</span>
        <h1>Compare centres</h1>
        <p>Compare up to three centres side by side. Highlighted rows have different reported values.</p>
        <p>Not reported means unknown, not unavailable. Confirm operating hours and availability with the centres.</p>
      </header>
      <ComparisonTray selection={selection} centres={!error && data ? data.centres : []} showCompare={false} />
      {!ready ? (
        <div className='state-panel'>
          <h2>Select two or three centres</h2>
          <p>Return to the search results and add centres to your shortlist.</p>
        </div>
      ) : error ? (
        <div className='state-panel' role='alert'>
          <h2>We couldn’t compare these centres</h2>
          <p>{error.message}</p>
          {error.status !== 404 && (
            <button
              className='button button-primary'
              type='button'
              onClick={(): void => {
                void mutate()
              }}
            >
              Retry
            </button>
          )}
        </div>
      ) : isLoading ? (
        <div className='state-panel' role='status'>
          Loading centre comparison…
        </div>
      ) : data ? (
        <>
          <div className='comparison-scroll' tabIndex={0} role='region' aria-label='Centre comparison table'>
            <table className='comparison-table'>
              <caption>Centre information and differences</caption>
              <thead>
                <tr>
                  <th scope='col'>Details</th>
                  {data.centres.map((centre: CentreDetails): ReactElement => (
                    <th scope='col' key={centre.id}>
                      <Link href={`/centres/${centre.id}?${params}`}>{centre.name ?? `Centre ${centre.id}`}</Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARISON_FIELDS.map((field: ComparisonFieldOption): ReactElement => {
                  const values = data.centres.map((centre: CentreDetails): string => getComparisonValue(centre, field.key))
                  const different = new Set(values.map((value: string): string => value.toLocaleLowerCase('en-SG'))).size > 1
                  return (
                    <tr key={field.key} className={different ? 'comparison-different' : undefined}>
                      <th scope='row'>
                        {field.label}
                        {different && <span className='difference-label'>Different</span>}
                      </th>
                      {data.centres.map((centre: CentreDetails, index: number): ReactElement => {
                        const href =
                          field.key === 'phone'
                            ? centre.phoneHref
                            : field.key === 'email'
                              ? centre.emailHref
                              : field.key === 'website'
                                ? centre.websiteHref
                                : null
                        const contact = field.key === 'phone' || field.key === 'email' || field.key === 'website'
                        return (
                          <td key={centre.id}>
                            {href ? (
                              <a
                                href={href}
                                target={field.key === 'website' ? '_blank' : undefined}
                                rel={field.key === 'website' ? 'noreferrer' : undefined}
                              >
                                {values[index]}
                              </a>
                            ) : (
                              values[index]
                            )}
                            {contact && centre[field.key] && !href && <span className='comparison-error'>Link unavailable</span>}
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className='freshness'>
            Snapshot retrieved{' '}
            {new Date(data.retrievedAt).toLocaleString('en-SG', {
              timeZone: 'Asia/Singapore',
              dateStyle: 'medium',
              timeStyle: 'short',
            })}{' '}
            SGT ·{' '}
            <a href={data.sourceUrl} target='_blank' rel='noreferrer'>
              View source dataset
            </a>
          </p>
        </>
      ) : null}
    </main>
  )
}

export default CentreComparison
