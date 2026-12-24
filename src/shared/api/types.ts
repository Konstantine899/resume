// ============================================
// Public / admin wire DTOs (E2 PR0)
// ============================================
//
// FSD constraint: `shared` may NOT import `entities`, so wire shapes are
// declared structurally here. They mirror the NestJS backend contracts.

export type PublicLocalizedText = {
  en: string;
  ru: string;
};

export type PublicAboutDto = {
  fullName: string;
  descriptions: PublicLocalizedText[];
  stats: Record<string, PublicLocalizedText>;
  statLabels?: Record<string, PublicLocalizedText>;
  ctaLabel: PublicLocalizedText | null;
  portrait?: string;
  stack?: string[];
};

export type ContactContentDto = {
  email: string;
  texts: Record<string, PublicLocalizedText>;
  formTexts: Record<string, PublicLocalizedText>;
  socialLinks: Record<string, { name: string; href: string }>;
};

export type PublicProjectDto = {
  id: string;
  title: string;
  description: PublicLocalizedText;
  techIcons: string[];
  link: string | null;
  image: string;
  category?: string;
  status?: string;
  featured: boolean;
  role?: PublicLocalizedText;
  metrics?: string[];
  year?: number;
};

export type PublicSkillTechnologyDto = {
  name: string;
  iconSvg: string;
  invertInDark?: boolean;
  iconFilter?: string;
};

export type PublicSkillCategoryDto = {
  category: string;
  categoryName: string;
  technologies: PublicSkillTechnologyDto[];
};

export type PublicJobDto = {
  id: string;
  company: string;
  position: PublicLocalizedText;
  period: string;
  startDate: string;
  endDate?: string | null;
  description: {
    en: string[];
    ru: string[];
  };
  technologies: string[];
  location: string;
  current: boolean;
  employmentType: string;
  level: string;
  /** Widened defensively: the backend may return null for "no link". */
  companyUrl?: string | null;
  featured: boolean;
};

export type PublicTechnologyDto = {
  key: string;
  url: string;
  invertInDark?: boolean;
};

export type ProblemDetails = {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  conflicts?: unknown;
};

// Admin mutation DTOs (§3.1). Flat wire shapes, no id/timestamps.

export type ProjectCreateDto = {
  title: string;
  description: PublicLocalizedText;
  techIcons: string[];
  link: string | null;
  image: string;
  category?: string;
  status?: string;
  featured: boolean;
  role?: PublicLocalizedText;
  metrics?: string[];
  year?: number;
};

export type ProjectUpdateDto = Partial<ProjectCreateDto>;

export type JobCreateDto = {
  company: string;
  position: PublicLocalizedText;
  period: string;
  startDate: string;
  endDate?: string | null;
  description: {
    en: string[];
    ru: string[];
  };
  technologies: string[];
  location: string;
  current: boolean;
  employmentType: string;
  level: string;
  companyUrl?: string;
  featured: boolean;
};

/**
 * Update body: same wire shape as create. `companyUrl: null` is the explicit
 * "clear the link" value; its absence leaves the stored link unchanged.
 */
export type JobUpdateDto = Partial<Omit<JobCreateDto, 'companyUrl'>> & {
  companyUrl?: string | null;
};

export type SkillCategoryUpsertDto = {
  category: string;
  categoryName: string;
  technologies: PublicSkillTechnologyDto[];
};

export type TechnologyUpsertDto = {
  key: string;
  url: string;
  invertInDark?: boolean;
};

// ============================================
// About DTOs (E2 §4.6 — server-backed About document)
// ============================================
//
// FSD constraint: `shared` may NOT import `entities/AboutContent`, so the
// wire shapes are declared structurally here. The domain document never
// carries `updatedAt`; the server version lives on these DTOs only.

/** Admin GET /about and PUT /about response: flat document + server version. */
export type AboutContentDto = PublicAboutDto & {
  updatedAt: string;
};

/** Flat PUT /about body: the whole document + optimistic-concurrency version. */
export type UpdateAboutContentInput = PublicAboutDto & {
  expectedUpdatedAt: string;
};

// ============================================
// Auth DTOs (Plan 2 step 2)
// ============================================

/** Login credentials sent to `/auth/login`. */
export type AuthCredentials = {
  email: string;
  password: string;
};

/** Registration credentials (alias with optional deviceId for parity). */
export type RegisterCredentials = AuthCredentials & {
  deviceId?: string;
};

/** Wire shape of `/auth/login` and `/auth/refresh`. */
export type AuthTokenResponse = {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
};

/** Wire shape of `/auth/me`. */
export type AuthUser = {
  id: string;
  email: string;
  role: string;
  theme: UserTheme;
  language: UserLanguage;
};

// ============================================
// Auth preferences DTOs (Phase A backend)
// ============================================
export type UserTheme = 'light' | 'dark';

// Contact messages (admin inbox, Phase 4)
export type ContactMessageAdminStatus = 'NEW' | 'READ' | 'REPLIED';
/** Allowed PATCH /contact/messages/:id body values (NEW is rejected by backend). */
export type ContactMessagePatchStatus = 'READ' | 'REPLIED';
export type ContactMessageAdminDto = {
  id: string;
  email: string;
  subject?: string | null;
  body: string;
  source?: string | null;
  locale?: string | null;
  status: ContactMessageAdminStatus;
  createdAt: string;
  readAt?: string | null;
  repliedAt?: string | null;
};

export type ContactMessagesPageDto = {
  items: ContactMessageAdminDto[];
  total: number;
};

export type ListContactMessagesQuery = {
  status?: 'ALL' | ContactMessageAdminStatus;
  skip?: number;
  take?: number;
};
export type UserLanguage = 'en' | 'ru';

/** Wire shape of PATCH /users/me/preferences. */
export type UpdatePreferencesInput = {
  theme?: UserTheme;
  language?: UserLanguage;
};

// ============================================
// Site settings DTO (Phase A backend)
// ============================================
export type SiteSettingsDto = {
  resumeUrl: string | null;
};

/** Strict PUT /site/settings body: `null` explicitly clears the resume link. */
export type SiteSettingsUpdateInput = {
  resumeUrl: string | null;
};

// Contact messages (plan-contact-crm / backend POST /contact/messages)
export type CreateContactMessageInput = {
  email: string;
  subject?: string;
  body: string;
  source?: string;
  locale?: UserLanguage;
  website?: string;
};

// ============================================
// Legacy content import DTOs (E12 POST /content/import)
// ============================================

export type ImportEntityCounts = {
  about: number;
  contact: number;
  projects: number;
  skillCategories: number;
  jobs: number;
  technologies: number;
};

export type ImportCounts = ImportEntityCounts & {
  total: number;
};

export type ImportIssue = {
  path: string;
  message: string;
};

export type ImportCreatedUpdatedIds = {
  projects: string[];
  skillCategories: string[];
  jobs: string[];
  technologies: string[];
};

export type ImportResult = {
  dryRun: boolean;
  willWrite: boolean;
  applied: boolean;
  counts: ImportCounts;
  newCounts: ImportCounts;
  updatedCounts: ImportCounts;
  createdIds: ImportCreatedUpdatedIds;
  updatedIds: ImportCreatedUpdatedIds;
  new: number;
  updated: number;
  errors: ImportIssue[];
  validationErrors: ImportIssue[];
  errorCount: number;
  diff: string[];
};

export type ContentImportInput = {
  dump: unknown;
  dryRun?: boolean;
};
