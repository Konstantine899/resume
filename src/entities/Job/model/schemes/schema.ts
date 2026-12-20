// ============================================
// Job zod schemas (plan_workhistory_crud §6/§7)
// ============================================
//
// One schema, one source of truth:
// - `JobSchema` — the full record: validates server DTOs and admin write
//   payloads (E2: jobs are server-backed, no localStorage envelope any
//   more). Dates arrive as ISO strings after JSON and are revived by
//   `z.coerce.date()` (A11 — the entity contract types them as Date and
//   `sortJobsByDate` calls `.getTime()`, so a string would NaN-sort the
//   vitrina).
//
// The admin FORM schema (zodResolver + i18n error keys, §7 table) lands in
// WU-6 derived from this shape — messages are NOT set here (i18n-first).

import { z } from 'zod';

import { EMPLOYMENT_TYPES, JOB_LEVELS } from '../constants/constants';
import type { EmploymentType, Job, JobLevel } from '../types/types';

/** Runtime enums from the SAME constants the admin selects render (A9). */
const employmentTypeEnum = z.enum(EMPLOYMENT_TYPES as [EmploymentType, ...EmploymentType[]]);
const levelEnum = z.enum(JOB_LEVELS as [JobLevel, ...JobLevel[]]);

export const JobSchema = z.object({
  id: z.string().min(1),
  company: z.string().trim().min(2).max(80),
  position: z.object({
    en: z.string().trim().min(3).max(100),
    ru: z.string().trim().min(3).max(100),
  }),
  /** Display dup of the dates (A5) — recomputed by the reducer, never manual. */
  period: z.string().min(1),
  // "start is not in the future" is a DELIBERATE form boundary, not an
  // entity rule (admin-jobs-refactor SPEC R-7): that clock-dependent check
  // validates admin UX input and lives in `jobFormSchema` (isFuture
  // refine). This schema only guarantees a parseable instant.
  startDate: z.coerce.date(),
  /** `null` ⇔ open-ended (typically `current: true`); ZodNullable short-circuits null. */
  endDate: z.coerce.date().nullable(),
  // Bullet cap mirrors jobFormSchema (`z.string().max(200)`) so the entity
  // rejects what the admin form can never produce (SPEC R-7).
  description: z.object({
    en: z.array(z.string().max(200)).min(1).max(6),
    ru: z.array(z.string().max(200)).min(1).max(6),
  }),
  technologies: z.array(z.string()).max(15),
  location: z.string().trim().min(2).max(80),
  current: z.boolean(),
  employmentType: employmentTypeEnum,
  level: levelEnum,
  /** Absolute URL or null (adapter normalizes absent/empty to null). */
  companyUrl: z.url().nullable().optional(),
  featured: z.boolean(),
});

// Compile-time guard: the schema's inferred output must stay assignable
// to the FSD contract — a schema drift breaks the build, not the runtime.
const _contractCheck: Job = {} as z.infer<typeof JobSchema>;
void _contractCheck;
