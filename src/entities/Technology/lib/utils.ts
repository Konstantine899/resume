// ============================================
// resolveTechIcons — keys → TechIcon[] (moved from entities/Project, D3)
// ============================================
//
// Production callers pass the catalog from the store (`selectAllTechnologies`
// through `pages`); the seed default exists only for bare tests/Storybook.
// Unknown keys are skipped with a defensive console.warn, exactly like the
// old TECH_ICONS implementation; entries whose URL fails `isTechnologyUrl`
// are skipped too (never feed an unsafe URL into an <img>).

import type { TechIcon } from '@/shared/ui/Card';

import { seedTechnologies } from '../model/constants/constants';
import type { Technology } from '../model/types/types';
import { isTechnologyUrl } from './adapters';

export const resolveTechIcons = (
  keys: string[],
  catalog: readonly Technology[] = seedTechnologies()
): TechIcon[] => {
  const table = new Map(catalog.map((tech) => [tech.key, tech]));
  const icons: TechIcon[] = [];
  for (const key of keys) {
    const tech = table.get(key);
    if (!tech) {
      // eslint-disable-next-line no-console
      console.warn(`[Technology] Unknown techIcons key "${key}" skipped`);
      continue;
    }
    if (!isTechnologyUrl(tech.url)) continue;
    // Strip the storage `key` — TechIcon output keeps `{ name, url,
    // invertInDark? }`. Since E0 server-adapted entries carry no `name`,
    // preserve an optional local display name or fall back to the catalog key.
    const icon: TechIcon = { name: tech.name ?? tech.key, url: tech.url };
    if (tech.invertInDark !== undefined) icon.invertInDark = tech.invertInDark;
    icons.push(icon);
  }
  return icons;
};
