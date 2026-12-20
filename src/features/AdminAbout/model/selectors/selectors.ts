// AboutContent selectors (plan About CRUD §4, E2 §4.6).

import type { AboutContent } from '@/entities/AboutContent';
import type { AboutContentRootState } from '../types/types';

/** Nullable: `null` means "nothing loaded yet" — never a production seed. */
export const selectAboutContent = (state: AboutContentRootState): AboutContent | null =>
  state.aboutContent ?? null;
