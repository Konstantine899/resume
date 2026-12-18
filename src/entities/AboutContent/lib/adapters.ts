// ============================================
// AboutContent adapters — public DTO → domain
// ============================================

import type { PublicAboutDto, PublicLocalizedText } from '@/shared/api';
import type { AboutContent } from '../model/types/types';

const copyLocalized = (value: PublicLocalizedText): PublicLocalizedText => ({
  en: value.en,
  ru: value.ru,
});

const copyRecord = (
  record: Record<string, PublicLocalizedText>
): Record<string, PublicLocalizedText> => {
  const result: Record<string, PublicLocalizedText> = {};
  for (const [key, value] of Object.entries(record)) {
    result[key] = copyLocalized(value);
  }
  return result;
};

/**
 * Public DTO → domain document. `updatedAt` is not part of the public wire
 * shape (D6). `stack === undefined` becomes `[]` (D9): the public contract
 * distinguishes "explicitly empty" from legacy local documents.
 */
export const adaptAboutContent = (dto: PublicAboutDto): AboutContent => {
  const content: AboutContent = {
    fullName: dto.fullName,
    descriptions: dto.descriptions.map(copyLocalized),
    stats: copyRecord(dto.stats),
    ctaLabel: dto.ctaLabel ? copyLocalized(dto.ctaLabel) : null,
    stack: dto.stack === undefined ? [] : [...dto.stack],
  };

  if (dto.statLabels !== undefined) {
    content.statLabels = copyRecord(dto.statLabels);
  }
  if (dto.portrait !== undefined) {
    content.portrait = dto.portrait;
  }

  return content;
};
