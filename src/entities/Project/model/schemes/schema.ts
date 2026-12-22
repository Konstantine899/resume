// ============================================
// Project zod schemas (plan_projects_crud §5, §7)
// ============================================
//
// Two schemas, one source of truth:
// - `ProjectSchema` — the collection record: validates server DTOs and
//   admin write payloads (E2: projects are server-backed, no localStorage
//   envelope any more).
// - `ProjectFormDataSchema` — the admin form (react-hook-form zodResolver);
//   derived via `.omit()` from `ProjectSchema`, so form fields and record
//   fields can NEVER drift apart.
//
// Limits come straight from the plan's validation table (§7), relaxed by
// mywork-detail-table rev.4 (every-row clear): title '' or 2–100 after trim;
// description locale ≤600 (empty allowed); techIcons 0..20 arbitrary string
// keys — membership in the live catalog is checked at FEATURE level
// (technologies-crud D2: entities never import entities);
// category/status optional; link = null | http(s):// | mailto: | tel:;
// image = '' (clear) | bare media key (`isMediaKey`) | internal `/…` |
// absolute http(s):// | base64 `data:image/…` ≤512K chars (superset union,
// plan project-images rev.3, media-pipeline Stage A/B);
// role requires BOTH locales when present; metric ≤40; year 2000…2100.
// Messages are NOT set here — the form maps failures to i18n keys (i18n-first).

import { z } from 'zod';

import { isMediaKey } from '@/shared/lib/media';

import { PROJECT_CATEGORIES, PROJECT_STATUSES } from '../constants/constants';
import type { Project, ProjectCategory, ProjectStatus } from '../types/types';

/** Runtime enums from the SAME constants the admin selects render (A5). */
const categoryEnum = z.enum(PROJECT_CATEGORIES as [ProjectCategory, ...ProjectCategory[]]);
const statusEnum = z.enum(PROJECT_STATUSES as [ProjectStatus, ...ProjectStatus[]]);

/** `null` (no link) | http(s):// | mailto: | tel: (backend safe protocols). */
const linkSchema = z.union([
  z.null(),
  z
    .string()
    .min(1)
    .refine((value) => /^(?:https?:\/\/|mailto:|tel:)/i.test(value.trim()), {
      message: 'Link must use http(s), mailto or tel',
    }),
]);

/**
 * image = superset union (plan project-images rev.3, решение 5):
 * - bare media key (`<uuid>.<ext>` or a `<uuid>-<width>.webp` variant) —
 *   the new pipeline stores the key, `mediaUrl` resolves it at render time;
 * - internal path `/…` — but NOT protocol-relative `//host` and not the
 *   browser-normalized `/\host` (backslash is a slash in special-scheme
 *   URLs, OPEN-2 rev.3);
 * - absolute `https://` | `http://` — http was already accepted by the
 *   legacy bare `z.url()`; rejecting it would silently invalidate an
 *   existing server DTO on read;
 * - `data:image/…` — strict raster prefix + 512K-char cap (defense in
 *   depth; the branch exists REGARDLESS of the FileUpload pilot, OPEN-6
 *   governs only where the pilot writes, not this schema).
 * `javascript:`/`ftp://`/`file:` are deliberately rejected (security).
 */
const DATA_IMAGE_MAX_CHARS = 512_000;

const imageSchema = z.union([
  /** '' = the CLEAR value (every-row Trash2, rev.4). */
  z.literal(''),
  /** Bare backend media key — the new upload contract (media-pipeline). */
  z.string().refine(isMediaKey, { message: 'Image must be a media key or a valid image URL' }),
  z
    .string()
    .min(2)
    .refine(
      (value) => value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\'),
      { message: 'Internal image path must start with a single slash' }
    ),
  z.url().refine((value) => value.startsWith('https://') || value.startsWith('http://'), {
    message: 'Absolute image URL must use http(s)',
  }),
  z
    .string()
    .regex(/^data:image\/(?:png|jpe?g|webp|gif|avif);base64,/i, {
      message: 'data: image must be a base64 raster image',
    })
    .max(DATA_IMAGE_MAX_CHARS, {
      message: `data: image must not exceed ${DATA_IMAGE_MAX_CHARS} chars`,
    }),
]);

export const ProjectSchema = z.object({
  id: z.string().min(1),
  /** '' = cleared (rev.4); a NON-empty title is still 2–100 after trim. */
  title: z
    .string()
    .trim()
    .max(100)
    .refine((value) => value === '' || value.length >= 2),
  description: z.object({
    en: z.string().max(600),
    ru: z.string().max(600),
  }),
  techIcons: z.array(z.string()).max(20),
  link: linkSchema,
  image: imageSchema,
  category: categoryEnum.optional(),
  status: statusEnum.optional(),
  featured: z.boolean(),
  role: z
    .object({
      en: z.string().trim().min(1),
      ru: z.string().trim().min(1),
    })
    .optional(),
  metrics: z.array(z.string().max(40)).optional(),
  year: z.number().int().min(2000).max(2100).optional(),
  /** ISO-8601 only — Date objects are never stored (§4, R-8). */
  createdAt: z.iso.datetime().optional(),
  updatedAt: z.iso.datetime().optional(),
});

/** Form fields only — `id`/`createdAt`/`updatedAt` are system-managed. */
export const ProjectFormDataSchema = ProjectSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type ProjectFormData = z.infer<typeof ProjectFormDataSchema>;

// Compile-time guard: the schema's inferred output must stay assignable
// to the FSD contract — a schema drift breaks the build, not the runtime.
const _contractCheck: Project = {} as z.infer<typeof ProjectSchema>;
void _contractCheck;
