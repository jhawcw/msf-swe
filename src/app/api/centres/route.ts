import { NextResponse } from 'next/server'
import { readSnapshot, searchCentres } from '~/lib/server/centres.ts'
import { logger } from '~/lib/server/logger.ts'
import { searchQuerySchema } from '~/schema/index.ts'
import type { ApiError, CentresSearchResponse } from '~/types/index.ts'

export const GET = async (request: Request): Promise<NextResponse<CentresSearchResponse | ApiError>> => {
  const url = new URL(request.url)
  const params = url.searchParams
  const requestParams = {
    q: params.get('q'),
    page: params.get('page'),
    programme: params.get('programme'),
    month: params.get('month'),
    vacancy: params.get('vacancy'),
    language: params.get('language'),
    spark: params.get('spark'),
  }
  logger.info('[GET /api/centres] has been hit with the following parameters', {
    method: request.method,
    path: url.pathname,
    params: requestParams,
  })
  const parsed = searchQuerySchema.safeParse({
    q: params.get('q') ?? undefined,
    page: params.get('page') ?? undefined,
    programme: params.get('programme') ?? undefined,
    month: params.get('month') ?? undefined,
    vacancy: params.get('vacancy') ?? undefined,
    language: params.get('language') ?? undefined,
    spark: params.get('spark') ?? undefined,
  })
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          'Enter a search of up to 120 characters, a page between 1 and 1,000,000, and valid filters. Select a programme before filtering month or vacancy.',
      },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  try {
    const snapshot = await readSnapshot()
    const searchResult = searchCentres(snapshot, parsed.data.q, parsed.data.page, parsed.data)
    return NextResponse.json(searchResult, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error: unknown) {
    logger.error('[ApiError] Unable to search the ECDA snapshot:', {
      error,
      method: request.method,
      path: url.pathname,
      params: requestParams,
    })
    return NextResponse.json(
      { error: 'Centre data is temporarily unavailable. Please try again shortly.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
