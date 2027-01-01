import filesystem from 'node:fs/promises'
import { resolve } from 'node:path'
import type { z } from 'zod'
import { emailLinkSchema, phoneLinkSchema, snapshotSchema, websiteLinkSchema } from '~/schema/index.ts'
import { DEFAULT_CENTRE_FILTERS, VACANCY_STATUSES } from '~/constants/index.ts'
import type {
  Centre,
  CentreDetails,
  CentreFilters,
  CentresSearchResponse,
  CentreSummary,
  EcdaSnapshot,
  Programme,
  VacancyMonth,
  VacancyStatus,
} from '~/types/index.ts'

const getVacancy = (centre: Centre, programme: Programme, month: VacancyMonth): VacancyStatus | null =>
  VACANCY_STATUSES.find((status: VacancyStatus): boolean => status === centre[`${programme}_vacancy_${month}`]) ?? null

const getLanguages = (centre: Centre): string[] =>
  (centre.second_languages_offered ?? '')
    .split('|')
    .map((language: string): string => language.trim())
    .filter((language: string): boolean => language !== '')

const getSparkCertification = (centre: Centre): boolean | null => {
  const status = centre.spark_certified?.toLowerCase()
  if (status === 'yes') return true
  if (status === 'no') return false
  return null
}

const toCentreSummary = (centre: Centre): CentreSummary => ({
  id: centre._id,
  code: centre.centre_code,
  name: centre.centre_name,
  address: centre.centre_address,
  postalCode: centre.postal_code,
  languages: getLanguages(centre),
  sparkCertified: getSparkCertification(centre),
})

const getContactHref = (value: string | null | undefined, schema: z.ZodType<string>): string | null => {
  if (value == null) return null
  const parsed = schema.safeParse(value)
  return parsed.success ? parsed.data : null
}

export const getCentreDetails = (snapshot: EcdaSnapshot, id: number): CentreDetails | null => {
  const centre = snapshot.centres.find((record: Centre): boolean => record._id === id)
  if (!centre) return null
  return {
    ...toCentreSummary(centre),
    operator: centre.organisation_description ?? null,
    weekdayHours: centre.weekday_full_day ?? null,
    saturdayHours: centre.saturday ?? null,
    extendedHours: centre.extended_operating_hours ?? null,
    phone: centre.centre_contact_no ?? null,
    phoneHref: getContactHref(centre.centre_contact_no, phoneLinkSchema),
    email: centre.centre_email_address ?? null,
    emailHref: getContactHref(centre.centre_email_address, emailLinkSchema),
    website: centre.centre_website ?? null,
    websiteHref: getContactHref(centre.centre_website, websiteLinkSchema),
    lastUpdated: centre.last_updated,
  }
}

export const readSnapshot = async (): Promise<EcdaSnapshot> => {
  const contents = await filesystem.readFile(resolve(process.cwd(), 'data/ecda-centres.json'), 'utf8')
  const snapshot = snapshotSchema.parse(JSON.parse(contents))
  if (
    snapshot.recordCount !== snapshot.centres.length ||
    new Set(snapshot.centres.map((centre: Centre): number => centre._id)).size !== snapshot.recordCount
  ) {
    throw new Error('ECDA snapshot has an inconsistent record count or duplicate IDs. Run npm run data:sync.')
  }
  return snapshot
}

export const searchCentres = (
  snapshot: EcdaSnapshot,
  query: string,
  requestedPage: number,
  filters: CentreFilters = DEFAULT_CENTRE_FILTERS,
): CentresSearchResponse => {
  const normalizedQuery = query.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-SG')
  const matches = snapshot.centres
    .filter(
      (centre: Centre): boolean =>
        normalizedQuery === '' ||
        [centre.centre_name, centre.centre_address, centre.postal_code].some(
          (value: string | null): boolean =>
            value !== null && value.replace(/\s+/g, ' ').toLocaleLowerCase('en-SG').includes(normalizedQuery),
        ),
    )
    .filter((centre: Centre): boolean => {
      if (
        filters.language &&
        !getLanguages(centre).some((language: string): boolean =>
          filters.language === 'others' ? /^others\s*:/i.test(language) : language.toLocaleLowerCase('en-SG') === filters.language,
        )
      )
        return false
      if (filters.spark && getSparkCertification(centre) !== (filters.spark === 'yes')) return false
      if (!filters.programme) return true
      const status = getVacancy(centre, filters.programme, filters.month)
      return status !== null && (filters.vacancy === '' || status === filters.vacancy)
    })
    .sort(
      (a: Centre, b: Centre): number =>
        Number(a.centre_name === null) - Number(b.centre_name === null) ||
        (a.centre_name ?? '').localeCompare(b.centre_name ?? '', 'en-SG') ||
        a._id - b._id,
    )
  const pageSize = 12
  const totalPages = Math.ceil(matches.length / pageSize)
  const page = Math.min(requestedPage, Math.max(totalPages, 1))
  return {
    centres: matches.slice((page - 1) * pageSize, page * pageSize).map((centre: Centre): CentreSummary => ({
      ...toCentreSummary(centre),
      ...(filters.programme ? { vacancy: getVacancy(centre, filters.programme, filters.month) ?? undefined } : {}),
    })),
    total: matches.length,
    page,
    pageSize,
    totalPages,
    retrievedAt: snapshot.retrievedAt,
    sourceUrl: snapshot.sourceUrl,
  }
}
