'use client'

import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, MapPin, Search, Sprout } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import type { ChangeEvent, FormEvent, ReactElement } from 'react'
import useSWR from 'swr'
import { ComparisonToggle, ComparisonTray } from '~/components/centre-comparison-controls.tsx'
import { fetchCentres } from '~/lib/client/centres.ts'
import { useCentreComparison } from '~/lib/client/use-centre-comparison.ts'
import {
  DEFAULT_CENTRE_FILTERS,
  LANGUAGES,
  LANGUAGE_LABELS,
  MONTH_LABELS,
  PROGRAMMES,
  PROGRAMME_LABELS,
  SPARK_FILTERS,
  SPARK_LABELS,
  VACANCY_MONTHS,
  VACANCY_STATUSES,
} from '~/constants/index.ts'
import type {
  CentresSearchResponse,
  CentreSummary,
  Language,
  Programme,
  RawCentreFilters,
  SparkFilter,
  VacancyMonth,
  VacancyStatus,
} from '~/types/index.ts'

const CentreSearch = (): ReactElement => {
  const router = useRouter()
  const params = useSearchParams()
  const selection = useCentreComparison()
  const query = params.get('q') ?? ''
  const requestedPage = params.get('page') ?? '1'
  const filters: RawCentreFilters = {
    programme: params.get('programme') ?? '',
    month: params.get('month') ?? 'current_month',
    vacancy: params.get('vacancy') ?? '',
    language: params.get('language') ?? '',
    spark: params.get('spark') ?? '',
  }
  const selectedProgramme = PROGRAMMES.find((programme: Programme): boolean => programme === filters.programme)
  const selectedMonth = VACANCY_MONTHS.find((month: VacancyMonth): boolean => month === filters.month)
  const hasFilters =
    filters.programme !== '' ||
    filters.month !== 'current_month' ||
    filters.vacancy !== '' ||
    filters.language !== '' ||
    filters.spark !== ''
  const apiParams = new URLSearchParams({ q: query, page: requestedPage })
  if (filters.programme) apiParams.set('programme', filters.programme)
  if (filters.month !== 'current_month') apiParams.set('month', filters.month)
  if (filters.vacancy) apiParams.set('vacancy', filters.vacancy)
  if (filters.language) apiParams.set('language', filters.language)
  if (filters.spark) apiParams.set('spark', filters.spark)
  const { data, error, isLoading, mutate } = useSWR<CentresSearchResponse, Error>(`/api/centres?${apiParams}`, fetchCentres, {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  })

  const navigate = (search: string, page: number, nextFilters: RawCentreFilters = filters): void => {
    const nextParams = new URLSearchParams()
    if (search) nextParams.set('q', search)
    if (page > 1) nextParams.set('page', String(page))
    if (nextFilters.programme) nextParams.set('programme', nextFilters.programme)
    if (nextFilters.month !== 'current_month') nextParams.set('month', nextFilters.month)
    if (nextFilters.vacancy) nextParams.set('vacancy', nextFilters.vacancy)
    if (nextFilters.language) nextParams.set('language', nextFilters.language)
    if (nextFilters.spark) nextParams.set('spark', nextFilters.spark)
    const compare = selection.valid ? selection.ids.join(',') : params.get('compare')
    if (compare) nextParams.set('compare', compare)
    router.push(nextParams.size ? `/?${nextParams}` : '/', { scroll: false })
  }

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    const value = new FormData(event.currentTarget).get('q')
    navigate(typeof value === 'string' ? value.trim() : '', 1)
  }

  return (
    <div className='finder'>
      <header className='site-header'>
        <div className='container header-inner'>
          <Link href='/' className='brand' aria-label='Preschool Finder home'>
            <span className='brand-icon'>
              <Sprout aria-hidden='true' size={25} />
            </span>
            <span>
              Preschool<span className='brand-secondary'>Finder</span>
            </span>
          </Link>
          <a
            className='source-link'
            href='https://data.gov.sg/datasets/d_696c994c50745b079b3684f0e90ffc53/view'
            target='_blank'
            rel='noreferrer'
          >
            ECDA open data <ArrowUpRight size={16} aria-hidden='true' />
          </a>
        </div>
      </header>

      <main id='main-content'>
        <section className='hero'>
          <div className='container hero-inner'>
            <div className='hero-copy'>
              <span className='eyebrow'>
                <span className='eyebrow-dot' /> A little help for a big decision
              </span>
              <h1>
                Small steps.
                <br />
                <span>Bright beginnings.</span>
              </h1>
              <p>Find a preschool that feels right for your family. Explore childcare centres and kindergartens across Singapore.</p>
              <div className='hero-note'>
                <BookOpen size={17} aria-hidden='true' /> Public centre information, all in one place
              </div>
            </div>
            <div className='hero-art' aria-hidden='true'>
              <div className='art-sun' />
              <div className='art-hill art-hill-back' />
              <div className='art-school'>
                <div className='art-roof' />
                <div className='art-window' />
                <div className='art-door' />
                <div className='art-window' />
              </div>
              <div className='art-tree'>
                <span />
                <i />
              </div>
              <div className='art-hill art-hill-front' />
              <span className='art-caption'>Room to learn. Space to grow.</span>
            </div>
          </div>
        </section>

        <section className='container search-section' aria-labelledby='search-heading'>
          <div className='search-panel'>
            <h2 id='search-heading'>Where would you like to start?</h2>
            <p>Search by centre name, street address, or postal code.</p>
            <form className='search-form' onSubmit={submit} role='search'>
              <label className='sr-only' htmlFor='centre-query'>
                Centre name, address, or postal code
              </label>
              <div className='search-input-wrap'>
                <Search size={21} aria-hidden='true' />
                <input
                  id='centre-query'
                  name='q'
                  type='search'
                  key={query}
                  defaultValue={query}
                  maxLength={120}
                  placeholder='Try “Tampines”, “Sparkletots”, or “459067”'
                />
              </div>
              <button className='button button-primary' type='submit'>
                Find centres <ArrowRight size={18} aria-hidden='true' />
              </button>
            </form>
            <div className='search-examples'>
              <span>Explore an area</span>
              {['Tampines', 'Bedok', 'Woodlands'].map((area: string): ReactElement => (
                <button type='button' key={area} className='chip' onClick={(): void => navigate(area, 1)}>
                  {area}
                </button>
              ))}
            </div>
            <fieldset className='filter-panel' aria-describedby='filter-help'>
              <legend>Narrow your options</legend>
              <div className='filter-controls'>
                <div className='filter-control'>
                  <label htmlFor='programme-filter'>Programme</label>
                  <select
                    id='programme-filter'
                    value={filters.programme}
                    onChange={(event: ChangeEvent<HTMLSelectElement>): void => {
                      const programme = event.target.value
                      navigate(query, 1, {
                        ...filters,
                        programme,
                        ...(programme === '' ? { month: 'current_month', vacancy: '' } : {}),
                      })
                    }}
                  >
                    <option value=''>All programmes</option>
                    {PROGRAMMES.map((programme: Programme): ReactElement => (
                      <option key={programme} value={programme}>
                        {PROGRAMME_LABELS[programme]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className='filter-control'>
                  <label htmlFor='month-filter'>Month</label>
                  <select
                    id='month-filter'
                    value={filters.month}
                    disabled={!filters.programme}
                    onChange={(event: ChangeEvent<HTMLSelectElement>): void =>
                      navigate(query, 1, { ...filters, month: event.target.value })
                    }
                  >
                    {VACANCY_MONTHS.map((month: VacancyMonth): ReactElement => (
                      <option key={month} value={month}>
                        {MONTH_LABELS[month]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className='filter-control'>
                  <label htmlFor='vacancy-filter'>Vacancy status</label>
                  <select
                    id='vacancy-filter'
                    value={filters.vacancy}
                    disabled={!filters.programme}
                    onChange={(event: ChangeEvent<HTMLSelectElement>): void =>
                      navigate(query, 1, { ...filters, vacancy: event.target.value })
                    }
                  >
                    <option value=''>Any reported status</option>
                    {VACANCY_STATUSES.map((status: VacancyStatus): ReactElement => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className='filter-controls preference-controls'>
                <div className='filter-control'>
                  <label htmlFor='language-filter'>Second language</label>
                  <select
                    id='language-filter'
                    value={filters.language}
                    aria-describedby='preference-help'
                    onChange={(event: ChangeEvent<HTMLSelectElement>): void =>
                      navigate(query, 1, { ...filters, language: event.target.value })
                    }
                  >
                    <option value=''>All languages</option>
                    {LANGUAGES.map((language: Language): ReactElement => (
                      <option key={language} value={language}>
                        {LANGUAGE_LABELS[language]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className='filter-control'>
                  <label htmlFor='spark-filter'>SPARK certification</label>
                  <select
                    id='spark-filter'
                    value={filters.spark}
                    aria-describedby='preference-help'
                    onChange={(event: ChangeEvent<HTMLSelectElement>): void =>
                      navigate(query, 1, { ...filters, spark: event.target.value })
                    }
                  >
                    <option value=''>Any certification status</option>
                    {SPARK_FILTERS.map((spark: SparkFilter): ReactElement => (
                      <option key={spark} value={spark}>
                        {SPARK_LABELS[spark]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <p className='preference-help' id='preference-help'>
                Languages are reported second languages. Other languages groups entries labelled Others by the source. Missing SPARK status
                is not treated as uncertified.
              </p>
              <div className='filter-help'>
                <p id='filter-help'>
                  Choose a programme to filter its vacancies. Months are relative to the source report, not today. Statuses are indicative,
                  not confirmed places.
                </p>
                {hasFilters && (
                  <button className='text-button' type='button' onClick={(): void => navigate(query, 1, DEFAULT_CENTRE_FILTERS)}>
                    Clear filters
                  </button>
                )}
              </div>
            </fieldset>
          </div>

          <ComparisonTray selection={selection} centres={data?.centres ?? []} />
          <div className='results-heading'>
            <div>
              <span className='section-kicker'>Your next chapter starts here</span>
              <h2>{query ? `Centres matching “${query}”` : 'Explore Singapore’s preschools'}</h2>
              <p role='status' aria-live='polite'>
                {isLoading
                  ? 'Finding centres…'
                  : error
                    ? 'We couldn’t load centre data.'
                    : data
                      ? `${data.total.toLocaleString('en-SG')} ${data.total === 1 ? 'centre' : 'centres'} found${data.total > 0 ? ` · Showing ${(data.page - 1) * data.pageSize + 1}–${Math.min(data.page * data.pageSize, data.total)}` : ''}`
                      : ''}
              </p>
            </div>
            {query && (
              <button className='text-button' type='button' onClick={(): void => navigate('', 1)}>
                Clear search
              </button>
            )}
          </div>

          {error ? (
            <div className='state-panel error-panel' role='alert'>
              <h3>Let’s try that again</h3>
              <p>{error.message}</p>
              <button
                className='button button-primary'
                type='button'
                onClick={(): void => {
                  void mutate()
                }}
              >
                Retry
              </button>
              <button className='button button-secondary' type='button' onClick={(): void => navigate('', 1, DEFAULT_CENTRE_FILTERS)}>
                Reset search
              </button>
            </div>
          ) : isLoading ? (
            <div className='centre-grid' aria-busy='true' aria-label='Loading centres'>
              {[1, 2, 3, 4, 5, 6].map((id: number): ReactElement => (
                <div className='centre-card skeleton-card' key={id}>
                  <div />
                  <div />
                  <div />
                </div>
              ))}
            </div>
          ) : data?.total === 0 ? (
            <div className='state-panel'>
              <Search size={32} aria-hidden='true' />
              <h3>No centres found just yet</h3>
              <p>Try a shorter centre name, a nearby street, or check the postal code.</p>
              <button type='button' className='button button-primary' onClick={(): void => navigate('', 1, DEFAULT_CENTRE_FILTERS)}>
                Explore all centres
              </button>
            </div>
          ) : data ? (
            <>
              <ul className='centre-grid' aria-label='Centre search results'>
                {data.centres.map((centre: CentreSummary): ReactElement => (
                  <li className='centre-card' key={centre.id}>
                    <div className='card-top'>
                      <span className='card-icon'>
                        <Sprout size={22} aria-hidden='true' />
                      </span>
                      <span className='card-label'>ECDA listing</span>
                    </div>
                    {centre.vacancy && selectedProgramme && selectedMonth && (
                      <div className='card-vacancy'>
                        <span className={`vacancy-badge vacancy-${centre.vacancy.toLowerCase()}`}>{centre.vacancy}</span>
                        <span>
                          {PROGRAMME_LABELS[selectedProgramme]} · {MONTH_LABELS[selectedMonth]}
                        </span>
                      </div>
                    )}
                    <h3>{centre.name ?? 'Centre name not provided'}</h3>
                    <div className='card-address'>
                      <MapPin size={17} aria-hidden='true' />
                      <p>{centre.address ?? 'Address not provided'}</p>
                    </div>
                    <div className='card-preferences'>
                      <p>
                        <strong>Second languages:</strong> {centre.languages.length > 0 ? centre.languages.join(' · ') : 'Not reported'}
                      </p>
                      <span className='certification-badge'>
                        {centre.sparkCertified === null
                          ? 'SPARK status not reported'
                          : centre.sparkCertified
                            ? SPARK_LABELS.yes
                            : SPARK_LABELS.no}
                      </span>
                    </div>
                    <div className='card-footer'>
                      <span>Singapore {centre.postalCode ?? '· Postal code unavailable'}</span>
                      <span>{centre.code ?? 'Code unavailable'}</span>
                    </div>
                    <Link
                      className='centre-details-link'
                      href={`/centres/${centre.id}${params.size ? `?${params}` : ''}`}
                      aria-label={`View details for ${centre.name ?? 'unnamed centre'}`}
                    >
                      View centre details <ArrowRight size={16} aria-hidden='true' />
                    </Link>
                    <ComparisonToggle centre={centre} selection={selection} />
                  </li>
                ))}
              </ul>
              {data.totalPages > 1 && (
                <nav className='pagination' aria-label='Search result pages'>
                  <button
                    type='button'
                    className='button button-secondary'
                    disabled={data.page === 1}
                    onClick={(): void => navigate(query, data.page - 1)}
                  >
                    <ArrowLeft size={17} aria-hidden='true' /> Previous
                  </button>
                  <span>
                    Page <strong>{data.page}</strong> of {data.totalPages}
                  </span>
                  <button
                    type='button'
                    className='button button-secondary'
                    disabled={data.page === data.totalPages}
                    onClick={(): void => navigate(query, data.page + 1)}
                  >
                    Next <ArrowRight size={17} aria-hidden='true' />
                  </button>
                </nav>
              )}
            </>
          ) : null}

          {data && !error && (
            <p className='freshness'>
              Snapshot retrieved{' '}
              {new Date(data.retrievedAt).toLocaleString('en-SG', { timeZone: 'Asia/Singapore', dateStyle: 'medium', timeStyle: 'short' })}{' '}
              SGT ·{' '}
              <a href={data.sourceUrl} target='_blank' rel='noreferrer'>
                View source dataset
              </a>
            </p>
          )}
          <aside className='information-note'>
            <BookOpen size={21} aria-hidden='true' />
            <p>
              <strong>A helpful starting point, not an enrolment service.</strong> Information comes from ECDA’s public dataset. Contact
              centres directly to confirm their latest information and availability.
            </p>
          </aside>
        </section>
      </main>
      <footer className='container site-footer'>
        <span>Preschool Finder · Made for brighter beginnings</span>
        <span>Independent project using data.gov.sg · Not an official government service</span>
      </footer>
    </div>
  )
}

export default CentreSearch
