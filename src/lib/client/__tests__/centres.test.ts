import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchCentreDetails, fetchCentres, fetchCentresComparison } from '~/lib/client/centres.ts'

afterEach((): void => {
  vi.restoreAllMocks()
})

describe('centre API fetchers', (): void => {
  it('preserves API messages and status codes for missing comparison centres', async (): Promise<void> => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'Centre 999999 is no longer listed.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    await expect(fetchCentresComparison('/api/centres/compare?ids=1,999999')).rejects.toMatchObject({
      message: 'Centre 999999 is no longer listed.',
      status: 404,
    })
  })

  it('rejects non-JSON responses with a clear resource-specific message', async (): Promise<void> => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('<html>Unavailable</html>', {
        status: 500,
        headers: { 'Content-Type': 'text/html' },
      }),
    )
    await expect(fetchCentreDetails('/api/centres/1')).rejects.toMatchObject({
      message: 'Unable to load centre details. Please try again.',
      status: 500,
    })
  })

  it('does not treat an API error payload as success even with HTTP 200', async (): Promise<void> => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unavailable' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    await expect(fetchCentres('/api/centres')).rejects.toMatchObject({ message: 'Unavailable', status: 200 })
  })
})
