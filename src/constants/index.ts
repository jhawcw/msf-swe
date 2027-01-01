import type { CentreFilters, ComparisonFieldOption, Language, Programme, SparkFilter, VacancyMonth } from '~/types/index.ts'

export const DATASET_ID = 'd_696c994c50745b079b3684f0e90ffc53'
export const DATASET_URL = `https://data.gov.sg/datasets/${DATASET_ID}/view`
export const MAX_COMPARE_CENTRES = 3
export const COMPARISON_FIELDS: readonly ComparisonFieldOption[] = [
  { key: 'code', label: 'Centre code' },
  { key: 'operator', label: 'Operator' },
  { key: 'address', label: 'Address' },
  { key: 'postalCode', label: 'Postal code' },
  { key: 'languages', label: 'Second languages' },
  { key: 'sparkCertified', label: 'SPARK certification' },
  { key: 'weekdayHours', label: 'Weekday hours' },
  { key: 'saturdayHours', label: 'Saturday hours' },
  { key: 'extendedHours', label: 'Extended operating hours' },
  { key: 'phone', label: 'Phone' },
  { key: 'email', label: 'Email' },
  { key: 'website', label: 'Website' },
  { key: 'lastUpdated', label: 'Source record updated' },
]

export const PROGRAMMES = ['infant', 'pg', 'n1', 'n2', 'k1', 'k2'] as const
export const VACANCY_MONTHS = [
  'current_month',
  'next_month',
  'third_month',
  'fourth_month',
  'fifth_month',
  'sixth_month',
  'seventh_month',
] as const
export const VACANCY_STATUSES = ['Available', 'Limited', 'Full'] as const
export const LANGUAGES = ['chinese', 'malay', 'tamil', 'others'] as const
export const SPARK_FILTERS = ['yes', 'no'] as const

export const DEFAULT_CENTRE_FILTERS: Readonly<CentreFilters> = {
  programme: '',
  month: 'current_month',
  vacancy: '',
  language: '',
  spark: '',
}

export const LANGUAGE_LABELS: Record<Language, string> = {
  chinese: 'Chinese',
  malay: 'Malay',
  tamil: 'Tamil',
  others: 'Other languages (as reported)',
}

export const SPARK_LABELS: Record<SparkFilter, string> = {
  yes: 'SPARK certified',
  no: 'Not SPARK certified',
}

export const PROGRAMME_LABELS: Record<Programme, string> = {
  infant: 'Infant care',
  pg: 'Playgroup',
  n1: 'Nursery 1',
  n2: 'Nursery 2',
  k1: 'Kindergarten 1',
  k2: 'Kindergarten 2',
}

export const MONTH_LABELS: Record<VacancyMonth, string> = {
  current_month: 'Current month (source)',
  next_month: 'Next month',
  third_month: 'In 2 months',
  fourth_month: 'In 3 months',
  fifth_month: 'In 4 months',
  sixth_month: 'In 5 months',
  seventh_month: 'In 6 months',
}
