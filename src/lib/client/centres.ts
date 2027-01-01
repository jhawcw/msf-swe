import type { ApiError, CentreDetailsResponse, CentresComparisonResponse, CentresSearchResponse } from '~/types/index.ts'

const fetchCentreData = async <Data extends object>(url: string, unavailableMessage: string): Promise<Data> => {
  const response = await fetch(url)
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw Object.assign(new Error(unavailableMessage), { status: response.status })
  }
  const body: Data | ApiError = await response.json()
  if (!response.ok || 'error' in body) {
    const message = 'error' in body && typeof body.error === 'string' ? body.error : unavailableMessage
    throw Object.assign(new Error(message), { status: response.status })
  }
  return body
}

export const fetchCentres = (url: string): Promise<CentresSearchResponse> =>
  fetchCentreData<CentresSearchResponse>(url, 'Unable to load centres. Please try again.')

export const fetchCentreDetails = (url: string): Promise<CentreDetailsResponse> =>
  fetchCentreData<CentreDetailsResponse>(url, 'Unable to load centre details. Please try again.')

export const fetchCentresComparison = (url: string): Promise<CentresComparisonResponse> =>
  fetchCentreData<CentresComparisonResponse>(url, 'Unable to load the comparison. Please try again.')
