import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchAllCentres, syncSnapshot } from '~/lib/server/ecda.ts'
import { DATASET_ID } from '~/constants/index.ts'
import { logger } from '~/lib/server/logger.ts'
import type { Logger } from 'winston'
import type { TestCentre } from '~/types/index.ts'

const centre: TestCentre = {
  _id: 1,
  centre_code: 'C1',
  centre_name: 'Example Preschool',
  centre_address: '1 Example Road',
  postal_code: '012345',
  last_updated: '2026-12-30',
  infant_vacancy_current_month: 'Available',
  remarks: 'na',
}

beforeEach((): void => {
  vi.useFakeTimers()
})
afterEach((): void => {
  vi.useRealTimers()
})

describe('#fetchAllCentres', (): void => {
  it('fetches every page and preserves columns while normalizing missing text', async (): Promise<void> => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json({
          success: true,
          result: { resource_id: DATASET_ID, total: 2, records: [centre] },
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          success: true,
          result: { resource_id: DATASET_ID, total: 2, records: [{ ...centre, _id: 2, centre_code: 'C2' }] },
        }),
      )

    const result = fetchAllCentres(fetchImpl)
    await vi.runAllTimersAsync()
    const centres = await result

    expect(centres).toHaveLength(2)
    expect(centres[0]).toMatchObject({
      postal_code: '012345',
      infant_vacancy_current_month: 'Available',
      remarks: null,
    })
    expect(
      fetchImpl.mock.calls.map(([input]: Parameters<typeof fetch>): string | null => new URL(String(input)).searchParams.get('offset')),
    ).toEqual(['0', '1'])
    expect(new URL(String(fetchImpl.mock.calls[0][0])).searchParams.get('sort')).toBe('_id asc')
  })

  it('honors Retry-After and retries the same page after rate limiting', async (): Promise<void> => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response('Rate limited', {
          status: 429,
          headers: { 'Retry-After': '10' },
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          success: true,
          result: { resource_id: DATASET_ID, total: 1, records: [centre] },
        }),
      )
    const warning = vi.spyOn(logger, 'warn').mockImplementation((): Logger => logger)
    try {
      const result = fetchAllCentres(fetchImpl)
      await vi.advanceTimersByTimeAsync(9_999)
      expect(fetchImpl).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(1)
      await expect(result).resolves.toHaveLength(1)
      expect(fetchImpl).toHaveBeenCalledTimes(2)
      expect(String(fetchImpl.mock.calls[0][0])).toBe(String(fetchImpl.mock.calls[1][0]))
      expect(warning).toHaveBeenCalledWith(expect.stringContaining('retrying'))
    } finally {
      warning.mockRestore()
    }
  })

  it.each([
    ['HTTP error', new Response('Forbidden', { status: 403 }), /HTTP 403/],
    ['API failure', Response.json({ success: false, error: 'Unavailable' }), /API reported failure/],
    [
      'invalid record',
      Response.json({
        success: true,
        result: { resource_id: DATASET_ID, total: 1, records: [{ ...centre, postal_code: 12345 }] },
      }),
      /Invalid ECDA response/,
    ],
    [
      'empty dataset',
      Response.json({
        success: true,
        result: { resource_id: DATASET_ID, total: 0, records: [] },
      }),
      /empty dataset/,
    ],
  ])('rejects %s', async (_name: string, response: Response, error: RegExp): Promise<void> => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(response)
    await expect(fetchAllCentres(fetchImpl)).rejects.toThrow(error)
  })

  it.each([
    [
      'early empty page',
      Response.json({
        success: true,
        result: { resource_id: DATASET_ID, total: 2, records: [] },
      }),
      /pagination ended early/,
    ],
    [
      'duplicate record',
      Response.json({
        success: true,
        result: { resource_id: DATASET_ID, total: 2, records: [centre] },
      }),
      /duplicate record/,
    ],
    [
      'changing total',
      Response.json({
        success: true,
        result: { resource_id: DATASET_ID, total: 3, records: [{ ...centre, _id: 2, centre_code: 'C2' }] },
      }),
      /count changed/,
    ],
  ])('rejects an incomplete sync: %s', async (_name: string, nextPage: Response, error: RegExp): Promise<void> => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json({
          success: true,
          result: { resource_id: DATASET_ID, total: 2, records: [centre] },
        }),
      )
      .mockResolvedValueOnce(nextPage)
    const assertion = expect(fetchAllCentres(fetchImpl)).rejects.toThrow(error)
    await vi.runAllTimersAsync()
    await assertion
  })
})

describe('#syncSnapshot', (): void => {
  let directory: string | undefined

  afterEach(async (): Promise<void> => {
    if (directory) await rm(directory, { recursive: true, force: true })
    directory = undefined
  })

  it('persists a complete snapshot with source metadata and no temporary files', async (): Promise<void> => {
    directory = await mkdtemp(join(tmpdir(), 'msf-ecda-test-'))
    const outputPath = join(directory, 'centres.json')
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        success: true,
        result: { resource_id: DATASET_ID, total: 1, records: [centre] },
      }),
    )

    const snapshot = await syncSnapshot(outputPath, fetchImpl)

    expect(JSON.parse(await readFile(outputPath, 'utf8'))).toEqual(snapshot)
    expect(snapshot).toMatchObject({ datasetId: DATASET_ID, recordCount: 1 })
    expect(snapshot.retrievedAt).toEqual(expect.any(String))
    expect(await readdir(directory)).toEqual(['centres.json'])
  })

  it('keeps an existing snapshot unchanged when a later page fails validation', async (): Promise<void> => {
    directory = await mkdtemp(join(tmpdir(), 'msf-ecda-test-'))
    const outputPath = join(directory, 'centres.json')
    await writeFile(outputPath, 'previous valid snapshot')
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json({
          success: true,
          result: { resource_id: DATASET_ID, total: 2, records: [centre] },
        }),
      )
      .mockResolvedValueOnce(Response.json({ success: true, result: {} }))

    const assertion = expect(syncSnapshot(outputPath, fetchImpl)).rejects.toThrow(/Invalid ECDA response/)
    await vi.runAllTimersAsync()
    await assertion
    expect(await readFile(outputPath, 'utf8')).toBe('previous valid snapshot')
    expect(await readdir(directory)).toEqual(['centres.json'])
  })
})
