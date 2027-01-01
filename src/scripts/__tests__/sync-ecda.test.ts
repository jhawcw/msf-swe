import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { centreSchema } from '~/schema/index.ts'
import type { EcdaSnapshot } from '~/types/index.ts'
import * as ecdaService from '~/lib/server/ecda.ts'
import { runSync } from '~/scripts/sync-ecda.ts'
import { logger } from '~/lib/server/logger.ts'
import type { Logger } from 'winston'

let syncSnapshotMock: MockInstance<typeof ecdaService.syncSnapshot>
const originalExitCode = process.exitCode

beforeEach((): void => {
  syncSnapshotMock = vi.spyOn(ecdaService, 'syncSnapshot')
  process.exitCode = undefined
  vi.spyOn(logger, 'info').mockImplementation((): Logger => logger)
  vi.spyOn(logger, 'error').mockImplementation((): Logger => logger)
})

afterEach((): void => {
  process.exitCode = originalExitCode
  vi.restoreAllMocks()
})

describe('sync-ecda script', (): void => {
  it('syncs to the project data directory and logs the saved count and retrieval time', async (): Promise<void> => {
    const snapshot: EcdaSnapshot = {
      datasetId: 'd_696c994c50745b079b3684f0e90ffc53',
      sourceUrl: 'https://data.gov.sg/datasets/d_696c994c50745b079b3684f0e90ffc53/view',
      retrievedAt: '2027-01-01T10:00:00.000Z',
      recordCount: 1,
      centres: [
        centreSchema.parse({
          _id: 1,
          centre_code: 'C1',
          centre_name: 'Example Preschool',
          centre_address: '1 Example Road',
          postal_code: '012345',
          last_updated: '2026-12-30',
        }),
      ],
    }
    syncSnapshotMock.mockResolvedValue(snapshot)

    await runSync()

    expect(syncSnapshotMock).toHaveBeenCalledExactlyOnceWith(resolve(process.cwd(), 'data/ecda-centres.json'))
    expect(logger.info).toHaveBeenCalledWith(`Saved 1 ECDA records to ${resolve(process.cwd(), 'data/ecda-centres.json')}`)
    expect(logger.info).toHaveBeenCalledWith('Retrieved at 2027-01-01T10:00:00.000Z')
    expect(logger.error).not.toHaveBeenCalled()
    expect(process.exitCode).toBeUndefined()
  })

  it('logs the original sync error and sets a nonzero exit code without logging success', async (): Promise<void> => {
    const error = new Error('ECDA request failed: HTTP 429')
    syncSnapshotMock.mockRejectedValue(error)

    await runSync()

    expect(logger.error).toHaveBeenCalledExactlyOnceWith('ECDA sync failed:', { error })
    expect(process.exitCode).toBe(1)
    expect(syncSnapshotMock).toHaveBeenCalledExactlyOnceWith(resolve(process.cwd(), 'data/ecda-centres.json'))
    expect(logger.info).not.toHaveBeenCalled()
  })
})
