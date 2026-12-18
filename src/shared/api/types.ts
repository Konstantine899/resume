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
// About portrait DTO (admin-about-table WU-14)
// ============================================
//
// FSD constraint again: `shared` may NOT import `entities/AboutContent`, so
// the portrait payload is declared STRUCTURALLY — and deliberately as
// `unknown`, NOT `Record<string, unknown>`: the entity contract is an
// `interface`, and an interface has no implicit index signature, so it is
// not assignable to `Record<string, unknown>` (verified with tsc). The
// consuming feature (AdminAbout) passes its concrete `AboutContent` (an
// `unknown` takes it with no cast) plus a persist seam that down-casts
// back to its own contract — so this layer stays free of feature/entity
// imports (allowedImports.shared = ['shared']).

/**
 * `updateAboutPortrait` argument: the full merged document (portrait path
 * already applied) plus the persistence seam injected by the feature. The
 * seam returns `true` when the document was written, `false` otherwise —
 * the same contract as the feature's `persistAboutContent`.
 *
 * The seam must be an ARROW FUNCTION at the call site: its parameter is
 * `unknown` (this layer cannot know the document shape), so passing a
 * named `(content: AboutContent) => boolean` reference directly would fail
 * strict parameter contravariance — the feature writes
 * `persist: (doc) => persistAboutContent(doc as AboutContent)`.
 */
export type UpdateAboutPortraitArg = {
  /** Full document, full-replace semantics; `portrait` carries the path. */
  content: unknown;
  /** Feature-owned persistence seam (localStorage today, API on swap). */
  persist: (content: unknown) => boolean | Promise<boolean>;
};

/**
 * `updateAboutPortrait` result: the persisted document. A `false` from the
 * persist seam is NOT part of this data type — it travels on the ERROR
 * channel (`{ status: 500, data: { message: 'persist-failed' } }`), so the
 * mutation REJECTS (`.unwrap()` throws), the caller toasts and never
 * dispatches (persist-THEN-dispatch invariant preserved).
 */
export type UpdateAboutPortraitResult = {
  /** The document the seam wrote — mirrors the `content` passed in today. */
  document: unknown;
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

// About document DTO (sync about plan)
export type AboutContentDto = {
  fullName: string;
  descriptions: { en: string; ru: string }[];
  stats: Record<string, { en: string; ru: string }>;
  statLabels?: Record<string, { en: string; ru: string }>;
  ctaLabel: { en: string; ru: string } | null;
  portrait?: string;
  /** Selected Technology keys in document order (contract v3); absent on legacy docs. */
  stack?: string[];
  updatedAt?: string;
  expectedUpdatedAt?: string;
  id?: string;
};

// Contact messages (admin inbox, Phase 4)
export type ContactMessageAdminStatus = 'NEW' | 'READ' | 'REPLIED';
export type ContactMessageAdminDto = {
  id: string;
  email: string;
  subject?: string;
  body: string;
  source?: string;
  locale?: string;
  status: ContactMessageAdminStatus;
  createdAt: string;
  readAt?: string;
  repliedAt?: string;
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

// Contact messages (plan-contact-crm / backend POST /contact/messages)
export type CreateContactMessageInput = {
  email: string;
  subject?: string;
  body: string;
  source?: string;
  locale?: UserLanguage;
  website?: string;
};
