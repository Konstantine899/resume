// ============================================
// ContactContent adapters — flat public DTO → domain
// ============================================

import type { ContactContentDto, PublicLocalizedText } from '@/shared/api';
import { isSafeHref } from '@/shared/lib/utils';
import type { ContactContent } from '../model/types/types';

const copyLocalized = (value: PublicLocalizedText): PublicLocalizedText => ({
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
 * Flat DTO → domain document. `null` stays `null` (no seed fallback here).
 * Unsafe social links are dropped on read so the vitrina never renders them
 * and the admin editor never round-trips them back to the server.
 */
export const adaptContactContent = (
  dto: ContactContentDto | null | undefined
): ContactContent | null => {
  if (!dto) return null;

  const socialLinks: ContactContent['socialLinks'] = {};
  const rawSocialLinks = dto.socialLinks;
  if (rawSocialLinks && typeof rawSocialLinks === 'object') {
    for (const [key, link] of Object.entries(rawSocialLinks)) {
      if (!link || typeof link.href !== 'string' || !isSafeHref(link.href)) {
        continue;
      }
      socialLinks[key] = {
        name: typeof link.name === 'string' && link.name.trim() !== '' ? link.name : key,
        href: link.href.trim(),
      };
    }
  }

  return {
    email: typeof dto.email === 'string' ? dto.email : '',
    texts: copyRecord(dto.texts),
    formTexts: copyRecord(dto.formTexts),
    socialLinks,
  };
};
