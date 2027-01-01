import { randomUUID } from 'node:crypto'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { z } from 'zod'
import type { Centre, EcdaSnapshot } from '~/types/index.ts'

export const DATASET_ID = 'd_696c994c50745b079b3684f0e90ffc53'
export const DATASET_URL = `https://data.gov.sg/datasets/${DATASET_ID}/view`
const SEARCH_URL = 'https://data.gov.sg/api/action/datastore_search'
const PAGE_SIZE = 100

const text = z
  .string()
  .nullable()
  .transform((value: string | null): string | null => {
    if (value === null) return null
    const trimmed = value.trim()
    return trimmed === '' || trimmed.toLowerCase() === 'na' ? null : trimmed
  })

export const centreSchema = z
  .object({
    _id: z.number().int().positive(),
    centre_code: text,
    centre_name: text,
    centre_address: text,
    postal_code: text,
    last_updated: text,
  })
  .catchall(text)

const responseSchema = z.discriminatedUnion('success', [
  z.object({
    success: z.literal(true),
    result: z.object({
      resource_id: z.literal(DATASET_ID),
      total: z.number().int().nonnegative(),
      records: z.array(centreSchema),
    }),
  }),
  z.object({
    success: z.literal(false),
    error: z.unknown().optional(),
  }),
])

const fetchPage = async (url: URL, fetchImpl: typeof fetch): Promise<Response> => {
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetchImpl(url, {
      signal: AbortSignal.timeout(30_000),
    })
    if (response.ok) return response
    const retryable = response.status === 429 || response.status >= 500
    if (!retryable || attempt === 2) {
      throw new Error(
        `ECDA request at offset ${url.searchParams.get('offset')} failed: HTTP ${response.status}. Retry npm run data:sync later.`,
      )
    }

    const retryAfter = response.headers.get('retry-after')
    const fallbackDelay = response.status === 429 ? 10_000 : 1_000 * 2 ** attempt
    const requestedDelay =
      retryAfter === null ? fallbackDelay : /^\d+$/.test(retryAfter) ? Number(retryAfter) * 1_000 : Date.parse(retryAfter) - Date.now()
    const delay = Number.isFinite(requestedDelay) ? Math.max(0, requestedDelay) : fallbackDelay
    if (delay > 60_000) {
      throw new Error(`ECDA requested a retry after ${retryAfter}; rerun data:sync later.`)
    }
    await response.body?.cancel()
    console.warn(`ECDA HTTP ${response.status}; retrying in ${delay / 1_000}s (attempt ${attempt + 2}/3).`)
    await new Promise<void>((resolve: () => void): void => {
      setTimeout(resolve, delay)
    })
  }
  throw new Error('ECDA request exhausted its retry attempts.')
}

export const fetchAllCentres = async (fetchImpl: typeof fetch = fetch): Promise<Centre[]> => {
  const centres: Centre[] = []
  const seenIds = new Set<number>()
  let expectedTotal: number | undefined

  while (expectedTotal === undefined || centres.length < expectedTotal) {
    const url = new URL(SEARCH_URL)
    url.searchParams.set('resource_id', DATASET_ID)
    url.searchParams.set('limit', String(PAGE_SIZE))
    url.searchParams.set('offset', String(centres.length))
    url.searchParams.set('sort', '_id asc')

    if (centres.length > 0) {
      // Public Datastore Search permits four requests per ten seconds.
      await new Promise<void>((resolve: () => void): void => {
        setTimeout(resolve, 2_600)
      })
    }
    const response = await fetchPage(url, fetchImpl)

    const parsed = responseSchema.safeParse(await response.json())
    if (!parsed.success) {
      throw new Error(`Invalid ECDA response at offset ${centres.length}: ${parsed.error.message}`)
    }
    const page = parsed.data
    if (!page.success) {
      throw new Error(`ECDA API reported failure: ${JSON.stringify(page.error)}`)
    }
    if (page.result.total === 0) {
      throw new Error('ECDA returned an empty dataset; refusing to save it.')
    }
    if (expectedTotal !== undefined && expectedTotal !== page.result.total) {
      throw new Error('ECDA record count changed during sync; rerun data:sync.')
    }
    expectedTotal = page.result.total
    if (page.result.records.length === 0) {
      throw new Error(`ECDA pagination ended early: received ${centres.length} of ${expectedTotal} records.`)
    }

    for (const centre of page.result.records) {
      if (seenIds.has(centre._id)) {
        throw new Error(`ECDA returned duplicate record ID ${centre._id}.`)
      }
      seenIds.add(centre._id)
      centres.push(centre)
    }
    if (centres.length > expectedTotal) {
      throw new Error('ECDA returned more records than its reported total.')
    }
  }

  return centres
}

export const syncSnapshot = async (outputPath: string, fetchImpl: typeof fetch = fetch): Promise<EcdaSnapshot> => {
  const centres = await fetchAllCentres(fetchImpl)
  const snapshot: EcdaSnapshot = {
    datasetId: DATASET_ID,
    sourceUrl: DATASET_URL,
    retrievedAt: new Date().toISOString(),
    recordCount: centres.length,
    centres,
  }

  await mkdir(dirname(outputPath), { recursive: true })
  const temporaryPath = `${outputPath}.${randomUUID()}.tmp`
  try {
    await writeFile(temporaryPath, `${JSON.stringify(snapshot, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' })
    // Rename within the same directory so readers never see a partial snapshot.
    await rename(temporaryPath, outputPath)
  } finally {
    await rm(temporaryPath, { force: true })
  }

  return snapshot
}
