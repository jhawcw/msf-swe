import { z } from 'zod'
import {
  DATASET_ID,
  DATASET_URL,
  LANGUAGES,
  MAX_COMPARE_CENTRES,
  PROGRAMMES,
  SPARK_FILTERS,
  VACANCY_MONTHS,
  VACANCY_STATUSES,
} from '~/constants/index.ts'
import type { CentreFilters } from '~/types/index.ts'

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

export const responseSchema = z.discriminatedUnion('success', [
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

export const snapshotSchema = z.object({
  datasetId: z.literal(DATASET_ID),
  sourceUrl: z.literal(DATASET_URL),
  retrievedAt: z.iso.datetime(),
  recordCount: z.number().int().positive(),
  centres: z.array(centreSchema),
})

export const centreFiltersSchema = z
  .object({
    programme: z.enum(PROGRAMMES).or(z.literal('')).default(''),
    month: z.enum(VACANCY_MONTHS).default('current_month'),
    vacancy: z.enum(VACANCY_STATUSES).or(z.literal('')).default(''),
    language: z.enum(LANGUAGES).or(z.literal('')).default(''),
    spark: z.enum(SPARK_FILTERS).or(z.literal('')).default(''),
  })
  .refine((filters: CentreFilters): boolean => filters.programme !== '' || (filters.month === 'current_month' && filters.vacancy === ''), {
    message: 'Select a programme before filtering month or vacancy.',
    path: ['programme'],
  })

export const searchQuerySchema = centreFiltersSchema.safeExtend({
  q: z.string().trim().max(120).default(''),
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
})

export const centreIdSchema = z.coerce.number<string>().int().positive().max(Number.MAX_SAFE_INTEGER)

export const comparisonSelectionSchema = z
  .string()
  .trim()
  .transform((value: string): string[] => (value === '' ? [] : value.split(',')))
  .pipe(z.array(centreIdSchema).max(MAX_COMPARE_CENTRES))
  .refine((ids: number[]): boolean => new Set(ids).size === ids.length, { message: 'Select distinct centres.' })

export const comparisonQuerySchema = z.object({
  ids: comparisonSelectionSchema.refine((ids: number[]): boolean => ids.length >= 2, { message: 'Select two or three centres.' }),
})

export const phoneLinkSchema = z
  .string()
  .trim()
  .regex(/^\+?[\d ()-]*\d[\d ()-]*$/)
  .transform((value: string): string => `tel:${value.replace(/[ ()-]/g, '')}`)

export const emailLinkSchema = z
  .string()
  .trim()
  .pipe(z.email())
  .transform((value: string): string => `mailto:${value}`)

export const websiteLinkSchema = z
  .string()
  .trim()
  .min(1)
  .transform((value: string): string => (/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`))
  .pipe(z.url({ protocol: /^https?$/ }))
