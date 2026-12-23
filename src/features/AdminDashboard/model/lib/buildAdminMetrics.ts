// ============================================
// AdminDashboard — pure metric builder
// ============================================
//
// Dashboard metrics are derived client-side from the already-loaded public
// read models (there is no admin metrics endpoint). `null` means the source
// query has no usable data (loading or failed without a cache), rendered as
// an em dash instead of a misleading zero.

import type { Project } from '@/entities/Project';
import type { SkillCategoryData } from '@/entities/Skill';
import type { AdminMetric } from '../types/types';

export const ADMIN_METRIC_UNAVAILABLE = '—';

export interface AdminMetricsInput {
  projects: readonly Project[] | null;
  skills: readonly SkillCategoryData[] | null;
  sections: number;
}

export const countSkillTechnologies = (categories: readonly SkillCategoryData[]): number =>
  categories.reduce((sum, category) => sum + category.technologies.length, 0);

export const buildAdminMetrics = ({
  projects,
  skills,
  sections,
}: AdminMetricsInput): AdminMetric[] => [
  {
    id: 'projects',
    labelKey: 'adminMetricProjects',
    value: projects === null ? ADMIN_METRIC_UNAVAILABLE : projects.length,
  },
  {
    id: 'skills',
    labelKey: 'adminMetricSkills',
    value: skills === null ? ADMIN_METRIC_UNAVAILABLE : countSkillTechnologies(skills),
  },
  {
    id: 'sections',
    labelKey: 'adminMetricSections',
    value: sections,
  },
];
