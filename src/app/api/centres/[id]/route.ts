import { NextResponse } from 'next/server'
import { getCentreDetails, readSnapshot } from '~/lib/server/centres.ts'
import { logger } from '~/lib/server/logger.ts'
import { centreIdSchema } from '~/schema/index.ts'
import type { ApiError, CentreDetailsResponse, CentreRouteContext } from '~/types/index.ts'

export const GET = async (request: Request, { params }: CentreRouteContext): Promise<NextResponse<CentreDetailsResponse | ApiError>> => {
  const { id } = await params
  const context = { method: request.method, path: new URL(request.url).pathname, params: { id } }
  logger.info('[GET /api/centres/:id] has been hit with the following parameters', context)
  const parsed = centreIdSchema.safeParse(id)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Use a positive integer centre ID.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } })
  }
  try {
    const snapshot = await readSnapshot()
    const centre = getCentreDetails(snapshot, parsed.data)
    if (!centre) {
      return NextResponse.json(
        { error: 'Centre not found. It may no longer be listed in the dataset.' },
        {
          status: 404,
          headers: { 'Cache-Control': 'no-store' },
        },
      )
    }
    return NextResponse.json(
      { centre, retrievedAt: snapshot.retrievedAt, sourceUrl: snapshot.sourceUrl },
      {
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  } catch (error: unknown) {
    logger.error('[ApiError] Unable to read centre details from the ECDA snapshot:', { error, ...context })
    return NextResponse.json(
      { error: 'Centre details are temporarily unavailable. Please try again shortly.' },
      {
        status: 500,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  }
}
