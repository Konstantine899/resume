// ============================================
// Job adapters — public DTO ↔ domain / admin write DTOs
// ============================================

import type { JobCreateDto, JobUpdateDto, PublicJobDto } from '@/shared/api';
import { EMPLOYMENT_TYPES, JOB_LEVELS } from '../model/constants/constants';
import type { EmploymentType, Job, JobLevel } from '../model/types/types';
import { formatJobPeriod } from './utils';

const isEmploymentType = (value: string): value is EmploymentType =>
  (EMPLOYMENT_TYPES as readonly string[]).includes(value);

const isJobLevel = (value: string): value is JobLevel =>
  (JOB_LEVELS as readonly string[]).includes(value);

const DEFAULT_EMPLOYMENT_TYPE: EmploymentType = 'full-time';
const DEFAULT_JOB_LEVEL: JobLevel = 'middle';

const toDate = (value: string): Date => new Date(value);

const optionalUrl = (value: string | undefined): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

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

  const job: Job = {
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
    featured: dto.featured,
  };

  const companyUrl = optionalUrl(dto.companyUrl);
  if (companyUrl !== undefined) job.companyUrl = companyUrl;

  return job;
};

const toWriteDto = (job: Job): JobCreateDto => {
  const body: JobCreateDto = {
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
  };

  const companyUrl = optionalUrl(job.companyUrl);
  if (companyUrl !== undefined) body.companyUrl = companyUrl;

  return body;
};

/** Create body: Dates → ISO, period recomputed, empty companyUrl → omitted. */
export const toJobCreateDto = (job: Job): JobCreateDto => toWriteDto(job);

/** Update body: same wire shape; id travels separately in the arg/URL. */
export const toJobUpdateDto = (job: Job): JobUpdateDto => toWriteDto(job);
