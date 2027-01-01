import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Logger } from 'winston'
import { GET } from '~/app/api/centres/[id]/route.ts'
import { DATASET_ID, DATASET_URL } from '~/constants/index.ts'
import * as centresService from '~/lib/server/centres.ts'
import { logger } from '~/lib/server/logger.ts'
import { centreSchema } from '~/schema/index.ts'
import type { EcdaSnapshot } from '~/types/index.ts'

const snapshot: EcdaSnapshot = {
  datasetId: DATASET_ID,
  sourceUrl: DATASET_URL,
  retrievedAt: '2027-01-01T11:00:00.000Z',
  recordCount: 1,
  centres: [
    centreSchema.parse({
      _id: 618,
      centre_code: 'ST0137',
      centre_name: 'Example Preschool',
      centre_address: '604 Woodlands Drive 42',
      postal_code: '730604',
      last_updated: '2026-10-29',
      weekday_full_day: '07:00-19:00',
      saturday: null,
      centre_contact_no: '63625530',
      centre_email_address: 'WS.CC.604@pcf.org.sg',
      centre_website: 'www.pcf.org.sg/sparkletots/',
      contactno_lifesg: '64853300',
    }),
  ],
}

beforeEach((): void => {
  vi.spyOn(logger, 'info').mockImplementation((): Logger => logger)
})

afterEach((): void => {
  vi.restoreAllMocks()
})

describe('GET /api/centres/:id', (): void => {
  it('returns centre details and freshness without exposing unrelated source fields or query parameters', async (): Promise<void> => {
    vi.spyOn(centresService, 'readSnapshot').mockResolvedValue(snapshot)
    const response = await GET(new Request('http://localhost/api/centres/618?q=ignored'), { params: Promise.resolve({ id: '618' }) })
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({
      centre: {
        id: 618,
        code: 'ST0137',
        name: 'Example Preschool',
        address: '604 Woodlands Drive 42',
        postalCode: '730604',
        languages: [],
        sparkCertified: null,
        operator: null,
        weekdayHours: '07:00-19:00',
        saturdayHours: null,
        extendedHours: null,
        phone: '63625530',
        phoneHref: 'tel:63625530',
        email: 'WS.CC.604@pcf.org.sg',
        emailHref: 'mailto:WS.CC.604@pcf.org.sg',
        website: 'www.pcf.org.sg/sparkletots/',
        websiteHref: 'https://www.pcf.org.sg/sparkletots/',
        lastUpdated: '2026-10-29',
      },
      retrievedAt: snapshot.retrievedAt,
      sourceUrl: DATASET_URL,
    })
    expect(logger.info).toHaveBeenCalledExactlyOnceWith('[GET /api/centres/:id] has been hit with the following parameters', {
      method: 'GET',
      path: '/api/centres/618',
      params: { id: '618' },
    })
  })

  it.each(['invalid', '0', '-1', '1.5', '9007199254740992'])(
    'rejects an invalid ID before reading the snapshot: %s',
    async (id: string): Promise<void> => {
      const read = vi.spyOn(centresService, 'readSnapshot')
      const response = await GET(new Request(`http://localhost/api/centres/${id}`), { params: Promise.resolve({ id }) })
      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({ error: 'Use a positive integer centre ID.' })
      expect(read).not.toHaveBeenCalled()
    },
  )

  it('returns an explicit 404 for a centre not in the snapshot', async (): Promise<void> => {
    vi.spyOn(centresService, 'readSnapshot').mockResolvedValue(snapshot)
    const response = await GET(new Request('http://localhost/api/centres/999999'), { params: Promise.resolve({ id: '999999' }) })
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Centre not found. It may no longer be listed in the dataset.' })
  })

  it('logs snapshot failures and returns 500 instead of an empty centre', async (): Promise<void> => {
    const error = new Error('Snapshot not found')
    vi.spyOn(centresService, 'readSnapshot').mockRejectedValue(error)
    const log = vi.spyOn(logger, 'error').mockImplementation((): Logger => logger)
    const response = await GET(new Request('http://localhost/api/centres/618'), { params: Promise.resolve({ id: '618' }) })
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'Centre details are temporarily unavailable. Please try again shortly.' })
    expect(log).toHaveBeenCalledExactlyOnceWith('[ApiError] Unable to read centre details from the ECDA snapshot:', {
      error,
      method: 'GET',
      path: '/api/centres/618',
      params: { id: '618' },
    })
  })
})
