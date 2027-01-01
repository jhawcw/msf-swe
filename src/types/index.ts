import type { z } from 'zod'
import type { centreSchema } from '~/schema/index.ts'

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

export interface CentreSummary {
  id: number
  code: string | null
  name: string | null
  address: string | null
  postalCode: string | null
}

export interface CentresSearchResponse {
  centres: CentreSummary[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  retrievedAt: string
  sourceUrl: string
}

export interface ApiError {
  error: string
}
