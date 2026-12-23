// ============================================
// buildAdminMetrics — pure dashboard metric derivation
// ============================================

import type { Project } from '@/entities/Project';
import type { SkillCategoryData } from '@/entities/Skill';
import { describe, expect, it } from 'vitest';

import {
  ADMIN_METRIC_UNAVAILABLE,
  buildAdminMetrics,
  countSkillTechnologies,
} from './buildAdminMetrics';

const makeProject = (id: string, featured: boolean): Project => ({
  id,
  title: `Project ${id}`,
  description: { en: 'EN', ru: 'RU' },
  techIcons: [],
  link: null,
  image: '',
  featured,
});

const SKILLS: SkillCategoryData[] = [
  {
    category: 'frontend',
    categoryName: 'Frontend',
    technologies: [{ name: 'React' }, { name: 'TypeScript' }, { name: 'Vite' }],
  },
  {
    category: 'backend',
    categoryName: 'Backend',
    technologies: [{ name: 'Node.js' }, { name: 'PostgreSQL' }],
  },
  {
    category: 'testing',
    categoryName: 'Testing',
    technologies: [],
  },
];

describe('buildAdminMetrics', () => {
  it('builds exactly the three dashboard cards with derived values', () => {
    const metrics = buildAdminMetrics({
      projects: [makeProject('1', true), makeProject('2', false), makeProject('3', false)],
      skills: SKILLS,
      sections: 5,
    });

    expect(metrics).toEqual([
      { id: 'projects', labelKey: 'adminMetricProjects', value: 3 },
      { id: 'skills', labelKey: 'adminMetricSkills', value: 5 },
      { id: 'sections', labelKey: 'adminMetricSections', value: 5 },
    ]);
  });

  it('counts all projects, not only featured ones', () => {
    const metrics = buildAdminMetrics({
      projects: [makeProject('1', true), makeProject('2', false)],
      skills: [],
      sections: 5,
    });

    expect(metrics[0]?.value).toBe(2);
  });

  it('renders zero values for fulfilled empty lists and keeps the sections count', () => {
    const metrics = buildAdminMetrics({ projects: [], skills: [], sections: 5 });

    expect(metrics.find((metric) => metric.id === 'projects')?.value).toBe(0);
    expect(metrics.find((metric) => metric.id === 'skills')?.value).toBe(0);
    expect(metrics.find((metric) => metric.id === 'sections')?.value).toBe(5);
  });

  it('counts individual technologies across all categories, including empty ones', () => {
    expect(countSkillTechnologies(SKILLS)).toBe(5);
    expect(countSkillTechnologies([])).toBe(0);
  });

  it('renders an em dash for unavailable sources', () => {
    const metrics = buildAdminMetrics({ projects: null, skills: null, sections: 5 });

    expect(metrics.find((metric) => metric.id === 'projects')?.value).toBe(
      ADMIN_METRIC_UNAVAILABLE
    );
    expect(metrics.find((metric) => metric.id === 'skills')?.value).toBe(ADMIN_METRIC_UNAVAILABLE);
    expect(metrics.find((metric) => metric.id === 'sections')?.value).toBe(5);
  });

  it('supports partial availability (one loaded, one unavailable)', () => {
    const metrics = buildAdminMetrics({
      projects: [makeProject('1', false)],
      skills: null,
      sections: 5,
    });

    expect(metrics.find((metric) => metric.id === 'projects')?.value).toBe(1);
    expect(metrics.find((metric) => metric.id === 'skills')?.value).toBe(ADMIN_METRIC_UNAVAILABLE);
  });
});
