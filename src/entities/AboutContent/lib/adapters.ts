// ============================================
// AboutContent adapters — public DTO → domain
// ============================================

import type { PublicAboutDto, PublicLocalizedText } from '@/shared/api';
import type { AboutContent } from '../model/types/types';

const copyLocalized = (value: PublicLocalizedText | null | undefined): PublicLocalizedText => ({
  en: typeof value?.en === 'string' ? value.en : '',
  ru: typeof value?.ru === 'string' ? value.ru : '',
});

const copyRecord = (
  record: Record<string, PublicLocalizedText> | null | undefined
): Record<string, PublicLocalizedText> => {
  const result: Record<string, PublicLocalizedText> = {};
  if (!record || typeof record !== 'object') {
    return result;
  }
  for (const [key, value] of Object.entries(record)) {
    if (value && typeof value === 'object') {
      result[key] = copyLocalized(value);
    }
  }
  return result;
};

/**
 * Public DTO → domain document. `null`/`undefined` stays `null` — there is no
 * seed fallback here (E2 §4.6). `updatedAt` is not part of the public wire
 * shape (D6) nor the domain document. `stack === undefined` becomes `[]` (D9):
 * the public contract distinguishes "explicitly empty" from legacy documents.
 */
export const adaptAboutContent = (dto: PublicAboutDto | null | undefined): AboutContent | null => {
  if (!dto) return null;

  const descriptions = Array.isArray(dto.descriptions)
    ? dto.descriptions
        .filter((paragraph): paragraph is PublicLocalizedText => Boolean(paragraph))
        .map(copyLocalized)
    : [];

  const content: AboutContent = {
    fullName: typeof dto.fullName === 'string' ? dto.fullName : '',
    descriptions,
    stats: copyRecord(dto.stats),
    ctaLabel: dto.ctaLabel ? copyLocalized(dto.ctaLabel) : null,
    stack: Array.isArray(dto.stack) ? [...dto.stack] : [],
  };

  if (dto.statLabels !== undefined) {
    content.statLabels = copyRecord(dto.statLabels);
  }
  if (dto.portrait !== undefined) {
    content.portrait = dto.portrait;
  }

  return content;
};
