import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '~/app/api/centres/route.ts'
import * as centresService from '~/lib/server/centres.ts'
import { DATASET_ID, DATASET_URL } from '~/constants/index.ts'
import { centreSchema } from '~/schema/index.ts'
import { logger } from '~/lib/server/logger.ts'
import type { Logger } from 'winston'
import type { EcdaSnapshot } from '~/types/index.ts'

beforeEach((): void => {
  vi.spyOn(logger, 'info').mockImplementation((): Logger => logger)
})

afterEach((): void => {
  vi.restoreAllMocks()
})

describe('GET /api/centres', (): void => {
  it('returns filtered, paginated centre summaries without sending other source columns', async (): Promise<void> => {
    const snapshot: EcdaSnapshot = {
      datasetId: DATASET_ID,
      sourceUrl: DATASET_URL,
      retrievedAt: '2027-01-01T11:00:00.000Z',
      recordCount: 1,
      centres: [
        centreSchema.parse({
          _id: 1,
          centre_code: 'C1',
          centre_name: 'Example Preschool',
          centre_address: '1 Bedok Road',
          postal_code: '012345',
          last_updated: null,
          infant_vacancy_current_month: 'Available',
        }),
      ],
    }
    vi.spyOn(centresService, 'readSnapshot').mockResolvedValue(snapshot)
    const response = await GET(new Request('http://localhost/api/centres?q=bedok'))
    expect(logger.info).toHaveBeenCalledExactlyOnceWith('[GET /api/centres] has been hit with the following parameters', {
      method: 'GET',
      path: '/api/centres',
      params: { q: 'bedok', page: null, programme: null, month: null, vacancy: null, language: null, spark: null },
    })
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({
      centres: [
        {
          id: 1,
          code: 'C1',
          name: 'Example Preschool',
          address: '1 Bedok Road',
          postalCode: '012345',
          languages: [],
          sparkCertified: null,
        },
      ],
      total: 1,
      page: 1,
      pageSize: 12,
      totalPages: 1,
      retrievedAt: snapshot.retrievedAt,
      sourceUrl: DATASET_URL,
    })
  })

  it('returns 400 for invalid input before reading the snapshot', async (): Promise<void> => {
    const read = vi.spyOn(centresService, 'readSnapshot')
    const response = await GET(new Request('http://localhost/api/centres?page=-1'))
    expect(logger.info).toHaveBeenCalledExactlyOnceWith('[GET /api/centres] has been hit with the following parameters', {
      method: 'GET',
      path: '/api/centres',
      params: { q: null, page: '-1', programme: null, month: null, vacancy: null, language: null, spark: null },
    })
    expect(response.status).toBe(400)
    expect(await response.json()).toHaveProperty('error')
    expect(read).not.toHaveBeenCalled()
  })

  it('logs missing data and returns an explicit 500 rather than empty results', async (): Promise<void> => {
    const error = new Error('Snapshot not found')
    vi.spyOn(centresService, 'readSnapshot').mockRejectedValue(error)
    const log = vi.spyOn(logger, 'error').mockImplementation((): Logger => logger)
    const response = await GET(new Request('http://localhost/api/centres'))
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'Centre data is temporarily unavailable. Please try again shortly.' })
    expect(log).toHaveBeenCalledExactlyOnceWith('[ApiError] Unable to search the ECDA snapshot:', {
      error,
      method: 'GET',
      path: '/api/centres',
      params: { q: null, page: null, programme: null, month: null, vacancy: null, language: null, spark: null },
    })
  })

  it('combines search with all filters and logs the allowlisted parameters', async (): Promise<void> => {
    const snapshot: EcdaSnapshot = {
      datasetId: DATASET_ID,
      sourceUrl: DATASET_URL,
      retrievedAt: '2027-01-01T11:00:00.000Z',
      recordCount: 2,
      centres: [
        centreSchema.parse({
          _id: 1,
          centre_code: 'C1',
          centre_name: 'Bedok Preschool',
          centre_address: 'Bedok Road',
          postal_code: '012345',
          last_updated: null,
          infant_vacancy_current_month: 'Full',
          infant_vacancy_next_month: 'Available',
          second_languages_offered: 'Chinese|Malay',
          spark_certified: 'No',
        }),
        centreSchema.parse({
          _id: 2,
          centre_code: 'C2',
          centre_name: 'Bedok Kindergarten',
          centre_address: 'Bedok Road',
          postal_code: '012346',
          last_updated: null,
          infant_vacancy_current_month: 'Not Applicable',
          infant_vacancy_next_month: 'Not Applicable',
        }),
      ],
    }
    vi.spyOn(centresService, 'readSnapshot').mockResolvedValue(snapshot)
    const response = await GET(
      new Request(
        'http://localhost/api/centres?q=bedok&programme=infant&month=next_month&vacancy=Available&language=chinese&spark=no&ignored=secret',
      ),
    )
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      total: 1,
      centres: [{ id: 1, name: 'Bedok Preschool', vacancy: 'Available', languages: ['Chinese', 'Malay'], sparkCertified: false }],
    })
    expect(logger.info).toHaveBeenCalledExactlyOnceWith('[GET /api/centres] has been hit with the following parameters', {
      method: 'GET',
      path: '/api/centres',
      params: { q: 'bedok', page: null, programme: 'infant', month: 'next_month', vacancy: 'Available', language: 'chinese', spark: 'no' },
    })
  })

  it.each([
    'programme=invalid',
    'programme=infant&month=eighth_month',
    'programme=pg&vacancy=Not%20Applicable',
    'vacancy=Available',
    'month=next_month',
    'language=invalid',
    'spark=unknown',
  ])('rejects invalid filter combinations before reading data: %s', async (query: string): Promise<void> => {
    const read = vi.spyOn(centresService, 'readSnapshot')
    const response = await GET(new Request(`http://localhost/api/centres?${query}`))
    expect(response.status).toBe(400)
    expect(await response.json()).toHaveProperty('error')
    expect(read).not.toHaveBeenCalled()
  })
})
