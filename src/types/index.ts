import type { z } from 'zod'
import type { centreSchema } from '~/schema/index.ts'
import type { LANGUAGES, PROGRAMMES, SPARK_FILTERS, VACANCY_MONTHS, VACANCY_STATUSES } from '~/constants/index.ts'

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
  languages: string[]
  sparkCertified: boolean | null
  vacancy?: VacancyStatus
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

export interface CentreDetails extends Omit<CentreSummary, 'vacancy'> {
  operator: string | null
  weekdayHours: string | null
  saturdayHours: string | null
  extendedHours: string | null
  phone: string | null
  phoneHref: string | null
  email: string | null
  emailHref: string | null
  website: string | null
  websiteHref: string | null
  lastUpdated: string | null
}

export interface CentreDetailsResponse {
  centre: CentreDetails
  retrievedAt: string
  sourceUrl: string
}

export type CentrePathParams = {
  id: string
}

export interface CentreRouteContext {
  params: Promise<CentrePathParams>
}

export interface CentreDetailsError extends Error {
  status?: number
}

export interface ApiError {
  error: string
}

export type Programme = (typeof PROGRAMMES)[number]
export type VacancyMonth = (typeof VACANCY_MONTHS)[number]
export type VacancyStatus = (typeof VACANCY_STATUSES)[number]
export type Language = (typeof LANGUAGES)[number]
export type SparkFilter = (typeof SPARK_FILTERS)[number]

export interface CentreFilters {
  programme: Programme | ''
  month: VacancyMonth
  vacancy: VacancyStatus | ''
  language: Language | ''
  spark: SparkFilter | ''
}

export type RawCentreFilters = { [Key in keyof CentreFilters]: string }
