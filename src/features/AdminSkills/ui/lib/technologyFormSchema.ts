// ============================================
// makeTechnologyFormSchema — RHF adapter for the technology form
// ============================================
//
// E2 §4.3: skills are name-backed. The form picks a technology from the
// catalog; the persisted SkillTechnology carries ONLY `name` (1–48),
// `iconSvg` (the catalog url when server-writable) and `invertInDark?`.
// `selectedTechKey` is form-local and never persisted.
//
// Validation:
// - selection exists in the catalog → `skillsErrTechName`;
// - derived name (`picked.name ?? picked.key`) is 1–48 chars →
//   `skillsErrTechNameLength`;
// - derived name is unique among the category's other technologies
//   (excluding the edited original) → `skillsErrTechExists`;
// - catalog url is server-writable — an http(s) URL, bare base media key, or
//   relative `/media/<base media key>` (never a legacy Vite `/assets/...`,
//   bare asset-key name, or other relative path) → `skillsErrIconWritable`.

import { z } from 'zod';

import { toSkillIconWriteValue, type SkillTechnology } from '@/entities/Skill';
import type { Technology } from '@/entities/Technology';

export const makeTechnologyFormSchema = (
  existingNames: readonly string[],
  technologies: readonly Technology[],
  originalName?: string
) =>
  z
    .object({
      selectedTechKey: z.string().trim().min(1, 'skillsErrTechName'),
      invertInDark: z.boolean(),
    })
    .superRefine((values, ctx) => {
      const picked = technologies.find((tech) => tech.key === values.selectedTechKey);
      if (!picked) {
        ctx.addIssue({
          code: 'custom',
          path: ['selectedTechKey'],
          message: 'skillsErrTechName',
        });
        return;
      }

      const name = (picked.name ?? picked.key).trim();
      if (name.length < 1 || name.length > 48) {
        ctx.addIssue({
          code: 'custom',
          path: ['selectedTechKey'],
          message: 'skillsErrTechNameLength',
        });
      }

      const normalizedOriginal = originalName?.trim();
      const others = existingNames
        .map((entry) => entry.trim())
        .filter((entry) => entry !== normalizedOriginal);
      if (others.includes(name)) {
        ctx.addIssue({
          code: 'custom',
          path: ['selectedTechKey'],
          message: 'skillsErrTechExists',
        });
      }

      if (toSkillIconWriteValue(picked.url) === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['selectedTechKey'],
          message: 'skillsErrIconWritable',
        });
      }
    });

export type TechnologyFormSchema = ReturnType<typeof makeTechnologyFormSchema>;
export type TechnologyFormValues = z.input<TechnologyFormSchema>;
export type TechnologyFormOutput = z.output<TechnologyFormSchema>;

export const emptyTechnologyFormValues = (): TechnologyFormValues => ({
  selectedTechKey: '',
  invertInDark: false,
});

/**
 * Existing record → form values. Skills no longer store a catalog link, so
 * the catalog selection is recovered by matching the persisted name against
 * `name ?? key` (with the raw key as a legacy fallback). An unmatched legacy
 * record starts without a selection and requires an explicit pick.
 */
export const toTechnologyFormValues = (
  technology: SkillTechnology,
  technologies: readonly Technology[] = []
): TechnologyFormValues => {
  const name = technology.name ?? '';
  const picked =
    technologies.find((tech) => (tech.name ?? tech.key) === name) ??
    technologies.find((tech) => tech.key === name);

  return {
    selectedTechKey: picked?.key ?? '',
    invertInDark: technology.invertInDark ?? picked?.invertInDark ?? false,
  };
};
