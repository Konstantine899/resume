/**
 * Публичные пропсы компонента Skills (UI-контракт фичи).
 * Данные-контракт (SkillCategory, SkillTechnology, SkillCategoryData, SKILLS_DATA)
 * живёт в `entities/Skill` (plan_skills_crud §1 — feature→feature запрещено).
 */
import type { SkillCategoryData } from '@/entities/Skill';

/** E2 §6 query lifecycle states the HomePage maps from `getSkills`. */
export type SkillsStatus = 'uninitialized' | 'pending' | 'fulfilled' | 'rejected';

export interface SkillsFeatureProps {
  /** Дополнительный CSS класс */
  className?: string;
  /** Test ID для тестирования */
  'data-testid'?: string;
  /**
   * Данные витрины из стора (server-backed, E2 §4.3).
   *
   * Legacy (без `status`): только при `content === undefined` (bare-тесты,
   * Storybook) витрина падает на seed `SKILLS_DATA`; явный `[]` показывает
   * пустое состояние, явный `null` — тоже seed (`content ?? SKILLS_DATA`).
   *
   * С `status` (E2 §6): seed не используется никогда — `content ?? []`,
   * отсутствие данных решает статус (skeleton / error+retry / empty).
   * react-redux в `features/Skills` ЗАПРЕЩЁН (R-5 hook-free).
   */
  content?: SkillCategoryData[] | null;
  /**
   * E2 §6 query lifecycle state: first-load skeleton (`pending` без данных),
   * error+retry (`rejected` без данных) и empty-плейсхолдер
   * (`fulfilled`/`uninitialized` без данных). Опущенный `status` сохраняет
   * legacy-поведение выше.
   */
  status?: SkillsStatus;
  /** Retry callback for the error placeholder (wired by HomePage). */
  onRetry?: () => void;
}
