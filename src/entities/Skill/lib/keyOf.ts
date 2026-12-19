import type { SkillTechnology } from '../model/types/types';

export const keyOf = (technology: SkillTechnology): string => technology.name ?? '';
