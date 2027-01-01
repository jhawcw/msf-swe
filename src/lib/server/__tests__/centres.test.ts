import filesystem from 'node:fs/promises'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readSnapshot, searchCentres } from '~/lib/server/centres.ts'
import { DATASET_ID, DATASET_URL } from '~/constants/index.ts'
import { centreSchema, searchQuerySchema } from '~/schema/index.ts'
import type { Centre, EcdaSnapshot } from '~/types/index.ts'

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
    }),
    centreSchema.parse({
      _id: 2,
      centre_code: 'C2',
      centre_name: 'Zebra Preschool',
      centre_address: '1 Tampines Road',
      postal_code: '654321',
      last_updated: null,
    }),
    centreSchema.parse({
      _id: 1,
      centre_code: 'C1',
      centre_name: 'Alpha Preschool',
      centre_address: '2 Tampines Road',
      postal_code: '123456',
      last_updated: null,
    }),
  ],
}

afterEach((): void => {
  vi.restoreAllMocks()
})

describe('#searchCentres', (): void => {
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
