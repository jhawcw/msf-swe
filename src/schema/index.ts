import { z } from 'zod'
import { DATASET_ID, DATASET_URL } from '~/constants/index.ts'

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

export const searchQuerySchema = z.object({
  q: z.string().trim().max(120).default(''),
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
})
