import filesystem from 'node:fs/promises'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getCentreDetails, readSnapshot, searchCentres } from '~/lib/server/centres.ts'
import { DATASET_ID, DATASET_URL, DEFAULT_CENTRE_FILTERS } from '~/constants/index.ts'
import { centreSchema, searchQuerySchema } from '~/schema/index.ts'
import type { Centre, EcdaSnapshot, Language, Programme, VacancyMonth, VacancyStatus } from '~/types/index.ts'

const snapshot: EcdaSnapshot = {
  datasetId: DATASET_ID,
  sourceUrl: DATASET_URL,
  retrievedAt: '2027-01-01T11:00:00.000Z',
  recordCount: 3,
  centres: [
    centreSchema.parse({
      _id: 3,
      centre_code: 'C3',
      centre_name: null,
      centre_address: 'Bedok Road',
      postal_code: '012345',
      last_updated: null,
      infant_vacancy_current_month: 'Not Applicable',
      infant_vacancy_next_month: 'Not Applicable',
      pg_vacancy_current_month: 'Available',
      second_languages_offered: 'Malay|Others: ARABIC',
      spark_certified: null,
    }),
    centreSchema.parse({
      _id: 2,
      centre_code: 'C2',
      centre_name: 'Zebra Preschool',
      centre_address: '1 Tampines Road',
      postal_code: '654321',
      last_updated: null,
      infant_vacancy_current_month: 'Full',
      infant_vacancy_next_month: 'Limited',
      k2_vacancy_seventh_month: 'Available',
      second_languages_offered: 'Chinese|Malay',
      spark_certified: 'No',
    }),
    centreSchema.parse({
      _id: 1,
      centre_code: 'C1',
      centre_name: 'Alpha Preschool',
      centre_address: '2 Tampines Road',
      postal_code: '123456',
      last_updated: null,
      infant_vacancy_current_month: 'Available',
      infant_vacancy_next_month: 'Full',
      k2_vacancy_seventh_month: 'Full',
      second_languages_offered: 'Chinese|Tamil',
      spark_certified: 'Yes',
    }),
  ],
}

afterEach((): void => {
  vi.restoreAllMocks()
})

describe('#searchCentres', (): void => {
  it.each<[Language, number[]]>([
    ['chinese', [1, 2]],
    ['malay', [2, 3]],
    ['tamil', [1]],
    ['others', [3]],
  ])('matches reported second language %s independently of programme selection', (language: Language, ids: number[]): void => {
    expect(
      searchCentres(snapshot, '', 1, { ...DEFAULT_CENTRE_FILTERS, language }).centres.map((centre: { id: number }): number => centre.id),
    ).toEqual(ids)
  })

  it.each<[string | null, number]>([
    [null, 0],
    ['', 0],
    ['Others: ARABIChinese', 0],
    ['Others: Chinese', 0],
    [' chinese | MALAY |Others: Japanese ', 1],
  ])('matches complete language tokens, ignoring case and whitespace: %s', (language: string | null, total: number): void => {
    const source: EcdaSnapshot = {
      ...snapshot,
      recordCount: 1,
      centres: [centreSchema.parse({ ...snapshot.centres[2], second_languages_offered: language })],
    }
    expect(searchCentres(source, '', 1, { ...DEFAULT_CENTRE_FILTERS, language: 'chinese' }).total).toBe(total)
    expect(searchCentres(source, '', 1).total).toBe(1)
  })

  it('combines language and certification with text, programme, month, and vacancy', (): void => {
    expect(
      searchCentres(snapshot, 'Tampines', 1, {
        ...DEFAULT_CENTRE_FILTERS,
        programme: 'infant',
        month: 'next_month',
        vacancy: 'Limited',
        language: 'malay',
        spark: 'no',
      }),
    ).toMatchObject({
      total: 1,
      centres: [{ id: 2, languages: ['Chinese', 'Malay'], sparkCertified: false, vacancy: 'Limited' }],
    })
    expect(
      searchCentres(snapshot, 'Tampines', 1, {
        ...DEFAULT_CENTRE_FILTERS,
        programme: 'infant',
        month: 'next_month',
        vacancy: 'Limited',
        language: 'malay',
        spark: 'yes',
      }).total,
    ).toBe(0)
    expect(searchCentres(snapshot, '', 1, { ...DEFAULT_CENTRE_FILTERS, spark: 'yes' })).toMatchObject({
      total: 1,
      centres: [{ id: 1, sparkCertified: true }],
    })
    expect(searchCentres(snapshot, '', 1, { ...DEFAULT_CENTRE_FILTERS, spark: 'no' })).toMatchObject({
      total: 1,
      centres: [{ id: 2, sparkCertified: false }],
    })
  })

  it.each([null, '', 'Unknown'])('does not treat missing or unknown SPARK status as uncertified: %s', (status: string | null): void => {
    const source: EcdaSnapshot = {
      ...snapshot,
      recordCount: 1,
      centres: [centreSchema.parse({ ...snapshot.centres[0], spark_certified: status, second_languages_offered: null })],
    }
    expect(searchCentres(source, '', 1, { ...DEFAULT_CENTRE_FILTERS, spark: 'no' }).total).toBe(0)
    expect(searchCentres(source, '', 1, { ...DEFAULT_CENTRE_FILTERS, spark: 'yes' }).total).toBe(0)
    expect(searchCentres(source, '', 1)).toMatchObject({ total: 1, centres: [{ sparkCertified: null, languages: [] }] })
  })

  it.each<[Programme, VacancyMonth, VacancyStatus | '', number[]]>([
    ['infant', 'current_month', '', [1, 2]],
    ['infant', 'current_month', 'Available', [1]],
    ['infant', 'next_month', 'Limited', [2]],
    ['infant', 'next_month', 'Full', [1]],
    ['pg', 'current_month', 'Available', [3]],
    ['k2', 'seventh_month', 'Available', [2]],
  ])('filters %s in %s with status %s', (programme: Programme, month: VacancyMonth, vacancy: VacancyStatus | '', ids: number[]): void => {
    expect(
      searchCentres(snapshot, '', 1, { ...DEFAULT_CENTRE_FILTERS, programme, month, vacancy }).centres.map(
        (centre: { id: number }): number => centre.id,
      ),
    ).toEqual(ids)
  })

  it('combines text and filters, and returns the selected programme/month status on cards', (): void => {
    expect(
      searchCentres(snapshot, 'Tampines', 1, { ...DEFAULT_CENTRE_FILTERS, programme: 'infant', month: 'next_month', vacancy: 'Limited' }),
    ).toMatchObject({
      total: 1,
      centres: [{ id: 2, vacancy: 'Limited' }],
    })
    expect(
      searchCentres(snapshot, 'Alpha', 1, { ...DEFAULT_CENTRE_FILTERS, programme: 'infant', month: 'next_month', vacancy: 'Limited' })
        .total,
    ).toBe(0)
  })

  it.each([null, 'Not Applicable', 'Unknown', ''])('does not claim programme support for status %s', (status: string | null): void => {
    const unknown: EcdaSnapshot = {
      ...snapshot,
      recordCount: 1,
      centres: [centreSchema.parse({ ...snapshot.centres[0], infant_vacancy_current_month: status })],
    }
    expect(
      searchCentres(unknown, '', 1, { ...DEFAULT_CENTRE_FILTERS, programme: 'infant', month: 'current_month', vacancy: '' }).total,
    ).toBe(0)
    expect(searchCentres(unknown, '', 1).total).toBe(1)
  })

  it('paginates after applying programme/vacancy or language/certification filters', (): void => {
    const larger: EcdaSnapshot = {
      ...snapshot,
      recordCount: 25,
      centres: Array.from({ length: 25 }, (_value: unknown, index: number): Centre =>
        centreSchema.parse({
          _id: index + 1,
          centre_code: `C${index}`,
          centre_name: `Centre ${String(index + 1).padStart(2, '0')}`,
          centre_address: 'Bedok',
          postal_code: '012345',
          last_updated: null,
          infant_vacancy_current_month: index % 2 === 0 ? 'Available' : 'Full',
          second_languages_offered: index < 12 ? 'Chinese' : 'Malay|Tamil',
          spark_certified: index < 12 ? 'No' : 'Yes',
        }),
      ),
    }
    expect(
      searchCentres(larger, 'Bedok', 2, { ...DEFAULT_CENTRE_FILTERS, programme: 'infant', month: 'current_month', vacancy: 'Available' }),
    ).toMatchObject({
      total: 13,
      totalPages: 2,
      page: 2,
      centres: [{ id: 25, vacancy: 'Available' }],
    })
    expect(searchCentres(larger, 'Bedok', 2, { ...DEFAULT_CENTRE_FILTERS, language: 'malay', spark: 'yes' })).toMatchObject({
      total: 13,
      totalPages: 2,
      page: 2,
      centres: [{ id: 25, languages: ['Malay', 'Tamil'], sparkCertified: true }],
    })
  })

  it.each([
    ['  aLPHa  ', [1]],
    ['TAMPINES', [1, 2]],
    ['012345', [3]],
    ['1   Tampines', [2]],
    ['not-a-centre', []],
  ])('matches names, addresses and string postal codes for %s', (query: string, ids: number[]): void => {
    expect(searchCentres(snapshot, query, 1).centres.map((centre: { id: number }): number => centre.id)).toEqual(ids)
  })

  it('returns a stable alphabetic first page for an empty query without mutating the snapshot', (): void => {
    const originalOrder = snapshot.centres.map((centre: Centre): number => centre._id)
    expect(searchCentres(snapshot, '', 1)).toMatchObject({ total: 3, page: 1, pageSize: 12, totalPages: 1 })
    expect(searchCentres(snapshot, '', 1).centres.map((centre: { id: number }): number => centre.id)).toEqual([1, 2, 3])
    expect(snapshot.centres.map((centre: Centre): number => centre._id)).toEqual(originalOrder)
  })

  it('includes centres with missing searchable fields when browsing all centres', (): void => {
    const missing: EcdaSnapshot = {
      ...snapshot,
      recordCount: 1,
      centres: [
        centreSchema.parse({ _id: 4, centre_code: null, centre_name: null, centre_address: null, postal_code: null, last_updated: null }),
      ],
    }
    expect(searchCentres(missing, '', 1)).toMatchObject({ total: 1, centres: [{ id: 4, name: null, address: null, postalCode: null }] })
    expect(searchCentres(missing, 'Bedok', 1).total).toBe(0)
  })

  it('paginates results and clamps a stale page to the last available page', (): void => {
    const larger: EcdaSnapshot = {
      ...snapshot,
      recordCount: 14,
      centres: Array.from({ length: 14 }, (_value: unknown, index: number): Centre =>
        centreSchema.parse({
          _id: index + 1,
          centre_code: `C${index + 1}`,
          centre_name: `Centre ${String(index + 1).padStart(2, '0')}`,
          centre_address: 'Tampines',
          postal_code: '012345',
          last_updated: null,
        }),
      ),
    }

    expect(searchCentres(larger, '', 1).centres).toHaveLength(12)
    expect(searchCentres(larger, '', 9)).toMatchObject({ total: 14, totalPages: 2, page: 2, centres: [{ id: 13 }, { id: 14 }] })
    expect(searchCentres(larger, 'no match', 9)).toMatchObject({ total: 0, totalPages: 0, page: 1, centres: [] })
  })

  it.each([{ q: 'x'.repeat(121) }, { page: '0' }, { page: '1.5' }, { page: 'abc' }])(
    'rejects invalid query parameters %j',
    (params: object): void => {
      expect(searchQuerySchema.safeParse(params).success).toBe(false)
    },
  )
})

describe('#getCentreDetails', (): void => {
  it('projects hours and centre contacts, creates usable links, and excludes unrelated source fields', (): void => {
    const source: EcdaSnapshot = {
      ...snapshot,
      recordCount: 1,
      centres: [
        centreSchema.parse({
          ...snapshot.centres[2],
          organisation_description: 'Example Operator',
          weekday_full_day: '07:00-19:00',
          saturday: '07:00-14:00',
          extended_operating_hours: 'No',
          centre_contact_no: '+65 6123-4567',
          centre_email_address: 'CENTRE@example.com',
          centre_website: 'www.example.com/preschool/',
          contactno_lifesg: '99999999',
          last_updated: '2026-10-29',
        }),
      ],
    }
    expect(getCentreDetails(source, 1)).toEqual({
      id: 1,
      code: 'C1',
      name: 'Alpha Preschool',
      address: '2 Tampines Road',
      postalCode: '123456',
      languages: ['Chinese', 'Tamil'],
      sparkCertified: true,
      operator: 'Example Operator',
      weekdayHours: '07:00-19:00',
      saturdayHours: '07:00-14:00',
      extendedHours: 'No',
      phone: '+65 6123-4567',
      phoneHref: 'tel:+6561234567',
      email: 'CENTRE@example.com',
      emailHref: 'mailto:CENTRE@example.com',
      website: 'www.example.com/preschool/',
      websiteHref: 'https://www.example.com/preschool/',
      lastUpdated: '2026-10-29',
    })
    expect(getCentreDetails(source, 999999)).toBeNull()
  })

  it('keeps missing hours and contact details unknown rather than inventing closures or contacts', (): void => {
    expect(getCentreDetails(snapshot, 3)).toMatchObject({
      weekdayHours: null,
      saturdayHours: null,
      extendedHours: null,
      phone: null,
      phoneHref: null,
      email: null,
      emailHref: null,
      website: null,
      websiteHref: null,
      lastUpdated: null,
    })
  })

  it.each<[string, string | null]>([
    ['https://example.com/centre', 'https://example.com/centre'],
    ['http://example.com/centre', 'http://example.com/centre'],
    ['example.com/centre', 'https://example.com/centre'],
    ['javascript:alert(1)', null],
    ['data:text/html,example', null],
    ['ftp://example.com', null],
    ['not a website', null],
  ])('only creates HTTP(S) website links for %s', (website: string, href: string | null): void => {
    const source: EcdaSnapshot = {
      ...snapshot,
      recordCount: 1,
      centres: [centreSchema.parse({ ...snapshot.centres[2], centre_website: website })],
    }
    expect(getCentreDetails(source, 1)).toMatchObject({ website, websiteHref: href })
  })

  it('preserves malformed contact text without creating invalid call or email actions', (): void => {
    const source: EcdaSnapshot = {
      ...snapshot,
      recordCount: 1,
      centres: [
        centreSchema.parse({
          ...snapshot.centres[2],
          centre_contact_no: '63625530;phone-context=example',
          centre_email_address: 'centre@example.com?subject=Unexpected',
        }),
      ],
    }
    expect(getCentreDetails(source, 1)).toMatchObject({
      phone: '63625530;phone-context=example',
      phoneHref: null,
      email: 'centre@example.com?subject=Unexpected',
      emailHref: null,
    })
  })
})

describe('#readSnapshot', (): void => {
  it('reads and validates a persisted snapshot', async (): Promise<void> => {
    const read = vi.spyOn(filesystem, 'readFile').mockResolvedValue(JSON.stringify(snapshot))
    await expect(readSnapshot()).resolves.toEqual(snapshot)
    expect(read).toHaveBeenCalledWith(expect.stringContaining('data/ecda-centres.json'), 'utf8')
  })

  it.each([
    'invalid json',
    JSON.stringify({ ...snapshot, recordCount: 5 }),
    JSON.stringify({ ...snapshot, centres: [snapshot.centres[0], snapshot.centres[0], snapshot.centres[0]] }),
    JSON.stringify({ ...snapshot, retrievedAt: 'not-a-date' }),
  ])('rejects malformed or inconsistent snapshots', async (contents: string): Promise<void> => {
    vi.spyOn(filesystem, 'readFile').mockResolvedValue(contents)
    await expect(readSnapshot()).rejects.toThrow()
  })
})
