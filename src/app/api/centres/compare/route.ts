import { NextResponse } from 'next/server'
import { getCentreDetails, readSnapshot } from '~/lib/server/centres.ts'
import { logger } from '~/lib/server/logger.ts'
import { comparisonQuerySchema } from '~/schema/index.ts'
import type { ApiError, CentreDetails, CentresComparisonResponse } from '~/types/index.ts'

export const GET = async (request: Request): Promise<NextResponse<CentresComparisonResponse | ApiError>> => {
  const url = new URL(request.url)
  const context = { method: request.method, path: url.pathname, params: { ids: url.searchParams.get('ids') } }
  logger.info('[GET /api/centres/compare] has been hit with the following parameters', context)
  const parsed = comparisonQuerySchema.safeParse({ ids: url.searchParams.get('ids') ?? '' })
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Choose two or three distinct positive integer centre IDs.' },
      {
        status: 400,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  }
  try {
    const snapshot = await readSnapshot()
    const centres: CentreDetails[] = []
    for (const id of parsed.data.ids) {
      const centre = getCentreDetails(snapshot, id)
      if (!centre) {
        return NextResponse.json(
          { error: `Centre ${id} is no longer listed. Remove it from the selection or return to results.` },
          {
            status: 404,
            headers: { 'Cache-Control': 'no-store' },
          },
        )
      }
      centres.push(centre)
    }
    return NextResponse.json(
      { centres, retrievedAt: snapshot.retrievedAt, sourceUrl: snapshot.sourceUrl },
      {
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  } catch (error: unknown) {
    logger.error('[ApiError] Unable to compare centres from the ECDA snapshot:', { error, ...context })
    return NextResponse.json(
      { error: 'Centre comparison is temporarily unavailable. Please try again shortly.' },
      {
        status: 500,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  }
}
