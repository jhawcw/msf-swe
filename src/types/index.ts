import type { z } from 'zod'
import type { centreSchema } from '~/lib/server/ecda.ts'

export type Centre = z.infer<typeof centreSchema>

export interface EcdaSnapshot {
  datasetId: string
  sourceUrl: string
  retrievedAt: string
  recordCount: number
  centres: Centre[]
}

export interface TestCentre {
  _id: number
  centre_code: string
  centre_name: string
  centre_address: string
  postal_code: string
  last_updated: string
  infant_vacancy_current_month: string
  remarks: string
}
