import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { syncSnapshot } from '~/lib/server/ecda.ts'
import type { EcdaSnapshot } from '~/types/index.ts'

export const runSync = async (): Promise<void> => {
  const outputPath = resolve(process.cwd(), 'data/ecda-centres.json')

  try {
    const snapshot: EcdaSnapshot = await syncSnapshot(outputPath)
    console.log(`Saved ${snapshot.recordCount} ECDA records to ${outputPath}`)
    console.log(`Retrieved at ${snapshot.retrievedAt}`)
  } catch (error: unknown) {
    console.error('ECDA sync failed:', error)
    process.exitCode = 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await runSync()
}
