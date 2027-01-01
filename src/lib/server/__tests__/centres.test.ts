import filesystem from 'node:fs/promises'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readSnapshot, searchCentres } from '~/lib/server/centres.ts'
import { DATASET_ID, DATASET_URL } from '~/constants/index.ts'
import { centreSchema, searchQuerySchema } from '~/schema/index.ts'
import type { Centre, EcdaSnapshot, Programme, VacancyMonth, VacancyStatus } from '~/types/index.ts'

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
    }),
  ],
}

afterEach((): void => {
  vi.restoreAllMocks()
})

describe('#searchCentres', (): void => {
  it.each<[Programme, VacancyMonth, VacancyStatus | '', number[]]>([
    ['infant', 'current_month', '', [1, 2]],
    ['infant', 'current_month', 'Available', [1]],
    ['infant', 'next_month', 'Limited', [2]],
    ['infant', 'next_month', 'Full', [1]],
    ['pg', 'current_month', 'Available', [3]],
    ['k2', 'seventh_month', 'Available', [2]],
  ])('filters %s in %s with status %s', (programme: Programme, month: VacancyMonth, vacancy: VacancyStatus | '', ids: number[]): void => {
    expect(
      searchCentres(snapshot, '', 1, { programme, month, vacancy }).centres.map((centre: { id: number }): number => centre.id),
    ).toEqual(ids)
  })

  it('combines text and filters, and returns the selected programme/month status on cards', (): void => {
    expect(searchCentres(snapshot, 'Tampines', 1, { programme: 'infant', month: 'next_month', vacancy: 'Limited' })).toMatchObject({
      total: 1,
      centres: [{ id: 2, vacancy: 'Limited' }],
    })
    expect(searchCentres(snapshot, 'Alpha', 1, { programme: 'infant', month: 'next_month', vacancy: 'Limited' }).total).toBe(0)
  })

  it.each([null, 'Not Applicable', 'Unknown', ''])('does not claim programme support for status %s', (status: string | null): void => {
    const unknown: EcdaSnapshot = {
      ...snapshot,
      recordCount: 1,
      centres: [centreSchema.parse({ ...snapshot.centres[0], infant_vacancy_current_month: status })],
    }
    expect(searchCentres(unknown, '', 1, { programme: 'infant', month: 'current_month', vacancy: '' }).total).toBe(0)
    expect(searchCentres(unknown, '', 1).total).toBe(1)
  })

  it('paginates after applying programme and vacancy filters', (): void => {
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
        }),
      ),
    }
    expect(searchCentres(larger, 'Bedok', 2, { programme: 'infant', month: 'current_month', vacancy: 'Available' })).toMatchObject({
      total: 13,
      totalPages: 2,
      page: 2,
      centres: [{ id: 25, vacancy: 'Available' }],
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
