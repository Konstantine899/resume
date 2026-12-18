// ============================================
// Project adapters — public DTO ↔ domain / admin write DTOs
// ============================================

import type {
  ProjectCreateDto,
  ProjectUpdateDto,
  PublicLocalizedText,
  PublicProjectDto,
} from '@/shared/api';
import { PROJECT_CATEGORIES, PROJECT_STATUSES } from '../model/constants/constants';
import type { ProjectFormData } from '../model/schemes/schema';
import type { Project, ProjectCategory, ProjectStatus } from '../model/types/types';

const SAFE_LINK_RE = /^(?:https?:\/\/|mailto:|tel:)/i;

/** Only http(s), mailto and tel links are safe to render as hrefs. */
export const isSafeProjectLink = (link: string | null | undefined): link is string => {
  if (typeof link !== 'string') return false;
  const trimmed = link.trim();
  return trimmed.length > 0 && SAFE_LINK_RE.test(trimmed);
};

/** Returns a safe href or null; unsafe/missing links are not rendered. */
export const toSafeProjectLink = (link: string | null | undefined): string | null => {
  if (!isSafeProjectLink(link)) return null;
  return link.trim();
};

const isProjectCategory = (value: string): value is ProjectCategory =>
  (PROJECT_CATEGORIES as readonly string[]).includes(value);

const isProjectStatus = (value: string): value is ProjectStatus =>
  (PROJECT_STATUSES as readonly string[]).includes(value);

const copyLocalized = (value: PublicLocalizedText): PublicLocalizedText => ({
  en: value.en,
  ru: value.ru,
});

export const adaptProject = (dto: PublicProjectDto): Project => {
  const project: Project = {
    id: dto.id,
    title: dto.title,
    description: copyLocalized(dto.description),
    techIcons: [...dto.techIcons],
    link: dto.link,
    image: dto.image,
    featured: dto.featured,
  };

  if (dto.category !== undefined) {
    if (isProjectCategory(dto.category)) {
      project.category = dto.category;
    } else {
      // eslint-disable-next-line no-console
      console.warn(`[entities/Project] Unknown category "${dto.category}" omitted`);
    }
  }

  if (dto.status !== undefined) {
    if (isProjectStatus(dto.status)) {
      project.status = dto.status;
    } else {
      // eslint-disable-next-line no-console
      console.warn(`[entities/Project] Unknown status "${dto.status}" omitted`);
    }
  }

  if (dto.role !== undefined) {
    project.role = copyLocalized(dto.role);
  }
  if (dto.metrics !== undefined) {
    project.metrics = [...dto.metrics];
  }
  if (dto.year !== undefined) {
    project.year = dto.year;
  }

  return project;
};

const buildWriteFields = (data: ProjectFormData): ProjectCreateDto => {
  const body: ProjectCreateDto = {
    title: data.title,
    description: copyLocalized(data.description),
    techIcons: [...data.techIcons],
    link: toSafeProjectLink(data.link),
    image: data.image,
    featured: data.featured,
  };

  if (data.category !== undefined) body.category = data.category;
  if (data.status !== undefined) body.status = data.status;
  if (data.role !== undefined) body.role = copyLocalized(data.role);
  if (data.metrics !== undefined) body.metrics = [...data.metrics];
  if (data.year !== undefined) body.year = data.year;

  return body;
};

/** Create body: no id/timestamps; image is required by the backend. */
export const toProjectCreateDto = (data: ProjectFormData): ProjectCreateDto =>
  buildWriteFields(data);

/** Update body: same strict fields, id travels separately in the URL/arg. */
export const toProjectUpdateDto = (data: ProjectFormData): ProjectUpdateDto =>
  buildWriteFields(data);

// Re-exported so form consumers can type link helpers without importing shared directly.
export type ProjectLink = Project['link'];
