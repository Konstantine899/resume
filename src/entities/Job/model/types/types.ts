// ============================================
// Job Entity - TypeScript Types
// ============================================

export interface JobItem {
  title: string;
  company: string;
  period: string;
  description: string;
  technologies?: string[];
}

/**
 * Job employment type
 */
export type EmploymentType = 'full-time' | 'part-time' | 'contract' | 'freelance' | 'internship';

/**
 * Job level types
 */
export type JobLevel = 'junior' | 'middle' | 'senior' | 'lead' | 'principal' | 'architect';

/**
 * Job interface
 */
export interface Job {
  id: string;
  company: string;
  /** Localized position title — rendered via the active language (no lossy RU translation at render time). */
  position: {
    en: string;
    ru: string;
  };
  period: string;
  startDate: Date;
  endDate: Date | null;
  description: {
    en: string[];
    ru: string[];
  };
  technologies: string[];
  location: string;
  current: boolean;
  employmentType: EmploymentType;
  level: JobLevel;
  /** Normalized by the adapter: a trimmed safe URL or `null` (never ''). */
  companyUrl?: string | null;
  featured: boolean;
}

/** Domain fields accepted by the write adapters — `id` never rides a body. */
export type JobWriteInput = Omit<Job, 'id'>;

/**
 * Job filters
 */
export interface JobFilters {
  level?: JobLevel;
  employmentType?: EmploymentType;
  featured?: boolean;
  search?: string;
}

/**
 * Job key type
 */
export type JobKey = keyof Job;
