'use client'

import { ArrowLeft, ArrowUpRight, Clock, MapPin, Phone } from 'lucide-react'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import type { ReactElement } from 'react'
import useSWR from 'swr'
import { SPARK_LABELS } from '~/constants/index.ts'
import type { ApiError, CentreDetailsError, CentreDetailsResponse, CentrePathParams } from '~/types/index.ts'

const fetchCentreDetails = async (url: string): Promise<CentreDetailsResponse> => {
  const response = await fetch(url)
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw Object.assign(new Error('Unable to load centre details. Please try again.'), { status: response.status })
  }
  const body: CentreDetailsResponse | ApiError = await response.json()
  if (!response.ok || 'error' in body) {
    throw Object.assign(new Error('error' in body ? body.error : 'Unable to load centre details. Please try again.'), {
      status: response.status,
    })
  }
  return body
}

const CentreDetails = (): ReactElement => {
  const { id } = useParams<CentrePathParams>()
  const params = useSearchParams()
  const backHref = params.size ? `/?${params}` : '/'
  const { data, error, isLoading, mutate } = useSWR<CentreDetailsResponse, CentreDetailsError>(
    `/api/centres/${encodeURIComponent(id)}`,
    fetchCentreDetails,
    { shouldRetryOnError: false, revalidateOnFocus: false },
  )
  const centre = data?.centre

  return (
    <main id='main-content' className='container details-page'>
      <Link className='details-back' href={backHref}>
        <ArrowLeft size={18} aria-hidden='true' /> Back to results
      </Link>
      {error ? (
        <div className='state-panel details-state' role='alert'>
          <h1>
            {error.status === 404 ? 'Centre not found' : error.status === 400 ? 'Invalid centre link' : 'We couldn’t load this centre'}
          </h1>
          <p>{error.message}</p>
          {error.status !== 404 && error.status !== 400 && (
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
        <div className='state-panel details-state' role='status'>
          <h1>Loading centre details…</h1>
        </div>
      ) : centre && data ? (
        <>
          <header className='details-heading'>
            <span className='section-kicker'>Centre details</span>
            <h1>{centre.name ?? 'Centre name not provided'}</h1>
            <p>Operator: {centre.operator ?? 'Not reported'}</p>
            <p className='details-address'>
              <MapPin size={18} aria-hidden='true' /> {centre.address ?? 'Address not provided'}
            </p>
            <p>
              Singapore {centre.postalCode ?? '· Postal code unavailable'} · Centre code: {centre.code ?? 'Not reported'}
            </p>
            <p>Second languages: {centre.languages.length > 0 ? centre.languages.join(' · ') : 'Not reported'}</p>
            <span className='certification-badge'>
              {centre.sparkCertified === null ? 'SPARK status not reported' : centre.sparkCertified ? SPARK_LABELS.yes : SPARK_LABELS.no}
            </span>
          </header>

          <div className='details-grid'>
            <section className='details-panel' aria-labelledby='hours-heading'>
              <h2 id='hours-heading'>
                <Clock size={21} aria-hidden='true' /> Operating hours
              </h2>
              <dl>
                <div>
                  <dt>Weekdays</dt>
                  <dd>{centre.weekdayHours ?? 'Not reported'}</dd>
                </div>
                <div>
                  <dt>Saturday</dt>
                  <dd>{centre.saturdayHours ?? 'Not reported'}</dd>
                </div>
                <div>
                  <dt>Extended operating hours</dt>
                  <dd>{centre.extendedHours ?? 'Not reported'}</dd>
                </div>
              </dl>
              <p className='details-note'>
                Hours are as reported by ECDA. Contact the centre to confirm, including public holidays. Missing hours do not mean the
                centre is closed.
              </p>
            </section>

            <section className='details-panel' aria-labelledby='contact-heading'>
              <h2 id='contact-heading'>
                <Phone size={21} aria-hidden='true' /> Contact the centre
              </h2>
              <dl>
                <div>
                  <dt>Phone</dt>
                  <dd>{centre.phoneHref ? <a href={centre.phoneHref}>{centre.phone}</a> : (centre.phone ?? 'Not reported')}</dd>
                  {centre.phone && !centre.phoneHref && (
                    <dd className='contact-warning'>Call link unavailable: number format could not be verified.</dd>
                  )}
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>{centre.emailHref ? <a href={centre.emailHref}>{centre.email}</a> : (centre.email ?? 'Not reported')}</dd>
                  {centre.email && !centre.emailHref && (
                    <dd className='contact-warning'>Email link unavailable: address format could not be verified.</dd>
                  )}
                </div>
                <div>
                  <dt>Website</dt>
                  <dd>
                    {centre.websiteHref ? (
                      <a href={centre.websiteHref} target='_blank' rel='noreferrer'>
                        {centre.website} <ArrowUpRight size={14} aria-hidden='true' />
                      </a>
                    ) : (
                      (centre.website ?? 'Not reported')
                    )}
                  </dd>
                  {centre.website && !centre.websiteHref && (
                    <dd className='contact-warning'>Website link unavailable: address format could not be verified.</dd>
                  )}
                </div>
              </dl>
              <p className='details-note'>
                These are the centre contact details reported by ECDA, not the separate LifeSG enquiry contacts. Contact the centre directly
                about enrolment and current vacancies.
              </p>
            </section>
          </div>
          <p className='freshness'>Source record updated: {centre.lastUpdated ?? 'Not reported'}</p>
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

export default CentreDetails
