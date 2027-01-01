import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Logger } from 'winston'
import { GET } from '~/app/api/centres/compare/route.ts'
import { DATASET_ID, DATASET_URL } from '~/constants/index.ts'
import * as centresService from '~/lib/server/centres.ts'
import { logger } from '~/lib/server/logger.ts'
import { centreSchema } from '~/schema/index.ts'
import type { Centre, CentresComparisonResponse, EcdaSnapshot } from '~/types/index.ts'

const snapshot: EcdaSnapshot = {
  datasetId: DATASET_ID,
  sourceUrl: DATASET_URL,
  retrievedAt: '2027-01-01T11:00:00.000Z',
  recordCount: 3,
  centres: [1, 2, 3].map((id: number): Centre =>
    centreSchema.parse({
      _id: id,
      centre_code: `C${id}`,
      centre_name: `Centre ${id}`,
      centre_address: 'Woodlands',
      postal_code: '730604',
      last_updated: null,
      weekday_full_day: '07:00-19:00',
      second_languages_offered: 'Chinese|Malay',
      spark_certified: 'Yes',
    }),
  ),
}

beforeEach((): void => {
  vi.spyOn(logger, 'info').mockImplementation((): Logger => logger)
})

afterEach((): void => {
  vi.restoreAllMocks()
})

describe('GET /api/centres/compare', (): void => {
  it.each<[string, number[]]>([
    ['2,1', [2, 1]],
    ['3,1,2', [3, 1, 2]],
  ])('returns two or three centres in selection order from one snapshot: %s', async (ids: string, expectedIds: number[]): Promise<void> => {
    const read = vi.spyOn(centresService, 'readSnapshot').mockResolvedValue(snapshot)
    const response = await GET(new Request(`http://localhost/api/centres/compare?ids=${ids}&q=not-a-match`))
    const body: CentresComparisonResponse = await response.json()
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(body.centres.map((centre: { id: number }): number => centre.id)).toEqual(expectedIds)
    expect(body).toMatchObject({ retrievedAt: snapshot.retrievedAt, sourceUrl: DATASET_URL })
    expect(body.centres[0]).toMatchObject({ weekdayHours: '07:00-19:00', languages: ['Chinese', 'Malay'], sparkCertified: true })
    expect(body.centres[0]).not.toHaveProperty('weekday_full_day')
    expect(read).toHaveBeenCalledExactlyOnceWith()
    expect(logger.info).toHaveBeenCalledExactlyOnceWith('[GET /api/centres/compare] has been hit with the following parameters', {
      method: 'GET',
      path: '/api/centres/compare',
      params: { ids },
    })
  })

  it.each(['', '1', '1,1', '1,2,3,4', '0,2', 'invalid,2'])(
    'rejects invalid cardinality, duplicate IDs, and invalid IDs before reading: %s',
    async (ids: string): Promise<void> => {
      const read = vi.spyOn(centresService, 'readSnapshot')
      const response = await GET(new Request(`http://localhost/api/centres/compare?ids=${ids}`))
      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({ error: 'Choose two or three distinct positive integer centre IDs.' })
      expect(read).not.toHaveBeenCalled()
    },
  )

  it('returns 404 identifying the missing selection instead of silently returning a partial comparison', async (): Promise<void> => {
    vi.spyOn(centresService, 'readSnapshot').mockResolvedValue(snapshot)
    const response = await GET(new Request('http://localhost/api/centres/compare?ids=1,999999'))
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({
      error: 'Centre 999999 is no longer listed. Remove it from the selection or return to results.',
    })
  })

  it('logs snapshot failures and returns an explicit 500', async (): Promise<void> => {
    const error = new Error('Snapshot unavailable')
    vi.spyOn(centresService, 'readSnapshot').mockRejectedValue(error)
    const log = vi.spyOn(logger, 'error').mockImplementation((): Logger => logger)
    const response = await GET(new Request('http://localhost/api/centres/compare?ids=1,2'))
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'Centre comparison is temporarily unavailable. Please try again shortly.' })
    expect(log).toHaveBeenCalledExactlyOnceWith('[ApiError] Unable to compare centres from the ECDA snapshot:', {
      error,
      method: 'GET',
      path: '/api/centres/compare',
      params: { ids: '1,2' },
    })
  })
})
