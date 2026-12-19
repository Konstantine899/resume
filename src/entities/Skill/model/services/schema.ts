// ============================================
// Skill zod schemas (E2 §4.3 — server-backed skills)
// ============================================
//
// Domain validation:
// - technology record — name is required (server limit 1–48), iconSvg is
//   required; read-only `iconFilter` is bounded (the adapter drops unsafe
//   filter values before they reach a style);
// - `SkillCategoryDataSchema` — categoryName 3–50, unique technology names
//   inside a category.
// Writes are validated/converted by the entity adapters (`toSkillTechnologyDto`)
// against the server-writable icon contract.

import { z } from 'zod';

import { keyOf } from '../../lib/keyOf';
import type { SkillCategoryData } from '../types/types';

export const SKILL_CATEGORY_VALUES = [
  'frontend',
  'backend',
  'testing',
  'devops',
  'methodologies',
  'architecture',
  'ai',
] as const;

const SkillCategorySchema = z.enum(SKILL_CATEGORY_VALUES);

const technologySchema = z.object({
  name: z.string().trim().min(1).max(48),
  iconSvg: z.string().trim().min(1),
  invertInDark: z.boolean().optional(),
  iconFilter: z.string().trim().max(200).optional(),
});

export const SkillCategoryDataSchema = z
  .object({
    category: SkillCategorySchema,
    categoryName: z.string().trim().min(3).max(50),
    technologies: z.array(technologySchema),
  })
  .refine(
    (category) => new Set(category.technologies.map(keyOf)).size === category.technologies.length,
    { message: 'duplicate technology key inside category' }
  );

// Compile-time guard: the schema's inferred output must stay assignable
// to the FSD contract — a schema drift breaks the build, not the runtime.
const _contractCheck: SkillCategoryData = {} as z.infer<typeof SkillCategoryDataSchema>;
void _contractCheck;
