// ============================================
// ContactContent adapters — flat public DTO → domain
// ============================================

import type { ContactContentDto, PublicLocalizedText } from '@/shared/api';
import type { ContactContent } from '../model/types/types';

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

/** Flat DTO → domain document. `null` stays `null` (no seed fallback here). */
export const adaptContactContent = (dto: ContactContentDto | null): ContactContent | null => {
  if (dto === null) return null;

  const socialLinks: ContactContent['socialLinks'] = {};
  for (const [key, link] of Object.entries(dto.socialLinks)) {
    socialLinks[key] = { name: link.name, href: link.href };
  }

  return {
    email: dto.email,
    texts: copyRecord(dto.texts),
    formTexts: copyRecord(dto.formTexts),
    socialLinks,
  };
};
