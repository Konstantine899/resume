// ============================================
// Job adapters — public DTO ↔ domain / admin write DTOs
// ============================================
//
// Boundary rules (E2 §4.4):
// - Dates are `Date` in the domain and ISO strings on the wire.
// - `period` is always recomputed from the dates + `current` — never trusted
//   from a payload.
// - `id` never rides a create/update body (the update id travels in the URL).
// - `companyUrl` is normalized to a trimmed string or `null` in the domain;
//   create omits an empty link, update sends `null` to clear it.
// - Only http(s), mailto and tel links may be rendered as hrefs.

import type { JobCreateDto, JobUpdateDto, PublicJobDto } from '@/shared/api';
import { EMPLOYMENT_TYPES, JOB_LEVELS } from '../model/constants/constants';
import type { EmploymentType, Job, JobLevel, JobWriteInput } from '../model/types/types';
import { formatJobPeriod } from './utils';

const SAFE_URL_RE = /^(?:https?:\/\/|mailto:|tel:)/i;

/** Only http(s), mailto and tel links are safe to render as hrefs. */
export const isSafeCompanyUrl = (url: string | null | undefined): url is string => {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return trimmed.length > 0 && SAFE_URL_RE.test(trimmed);
};

/** Returns a safe href or null; unsafe/missing links must not become links. */
export const toSafeCompanyUrl = (url: string | null | undefined): string | null =>
  isSafeCompanyUrl(url) ? url.trim() : null;

/** Absent, empty and null collapse to one domain value: `null`. */
const normalizeCompanyUrl = (value: string | null | undefined): string | null => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const isEmploymentType = (value: string): value is EmploymentType =>
  (EMPLOYMENT_TYPES as readonly string[]).includes(value);

const isJobLevel = (value: string): value is JobLevel =>
  (JOB_LEVELS as readonly string[]).includes(value);

const DEFAULT_EMPLOYMENT_TYPE: EmploymentType = 'full-time';
const DEFAULT_JOB_LEVEL: JobLevel = 'middle';

const toDate = (value: string): Date => new Date(value);

export const adaptJob = (dto: PublicJobDto): Job => {
  let employmentType: EmploymentType;
  if (isEmploymentType(dto.employmentType)) {
    employmentType = dto.employmentType;
  } else {
    // eslint-disable-next-line no-console
    console.warn(
      `[entities/Job] Unknown employmentType "${dto.employmentType}" defaulted to "${DEFAULT_EMPLOYMENT_TYPE}"`
    );
    employmentType = DEFAULT_EMPLOYMENT_TYPE;
  }

  let level: JobLevel;
  if (isJobLevel(dto.level)) {
    level = dto.level;
  } else {
    // eslint-disable-next-line no-console
    console.warn(`[entities/Job] Unknown level "${dto.level}" defaulted to "${DEFAULT_JOB_LEVEL}"`);
    level = DEFAULT_JOB_LEVEL;
  }

  return {
    id: dto.id,
    company: dto.company,
    position: { en: dto.position.en, ru: dto.position.ru },
    period: dto.period,
    startDate: toDate(dto.startDate),
    endDate: dto.endDate ? toDate(dto.endDate) : null,
    description: {
      en: [...dto.description.en],
      ru: [...dto.description.ru],
    },
    technologies: [...dto.technologies],
    location: dto.location,
    current: dto.current,
    employmentType,
    level,
    companyUrl: normalizeCompanyUrl(dto.companyUrl),
    featured: dto.featured,
  };
};

/** Shared wire builder: Dates → ISO, period recomputed, no id/timestamps. */
const buildWriteDto = (job: JobWriteInput): Omit<JobCreateDto, 'companyUrl'> => ({
  company: job.company,
  position: { en: job.position.en, ru: job.position.ru },
  period: formatJobPeriod(job.startDate, job.endDate, job.current),
  startDate: job.startDate.toISOString(),
  endDate: job.endDate ? job.endDate.toISOString() : null,
  description: {
    en: [...job.description.en],
    ru: [...job.description.ru],
  },
  technologies: [...job.technologies],
  location: job.location,
  current: job.current,
  employmentType: job.employmentType,
  level: job.level,
  featured: job.featured,
});

/** Create body: empty companyUrl is OMITTED (the field is optional). */
export const toJobCreateDto = (job: JobWriteInput): JobCreateDto => {
  const body: JobCreateDto = buildWriteDto(job);
  const companyUrl = normalizeCompanyUrl(job.companyUrl);
  if (companyUrl !== null) body.companyUrl = companyUrl;
  return body;
};

/** Update body: empty companyUrl becomes `null` (explicit "clear the link"). */
export const toJobUpdateDto = (job: JobWriteInput): JobUpdateDto => {
  const body: JobUpdateDto = buildWriteDto(job);
  body.companyUrl = normalizeCompanyUrl(job.companyUrl);
  return body;
};
