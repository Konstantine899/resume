/**
 * Публичные пропсы компонента Skills (UI-контракт фичи).
 * Данные-контракт (SkillCategory, SkillTechnology, SkillCategoryData, SKILLS_DATA)
 * живёт в `entities/Skill` (plan_skills_crud §1 — feature→feature запрещено).
 */
import type { SkillCategoryData } from '@/entities/Skill';

export interface SkillsFeatureProps {
  /** Дополнительный CSS класс */
  className?: string;
  /** Test ID для тестирования */
  'data-testid'?: string;
  /**
   * Данные витрины из стора (server-backed, E2 §4.3).
   * Опциональный проп: только при `content === undefined` (bare-тесты,
   * Storybook) витрина падает на seed `SKILLS_DATA`; явный `[]` показывает
   * пустое состояние. react-redux в `features/Skills` ЗАПРЕЩЁН (R-5 hook-free).
   */
  content?: SkillCategoryData[];
}
