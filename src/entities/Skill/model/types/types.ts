/**
 * Категория навыка для группировки технологий
 */
export type SkillCategory =
  'frontend' | 'backend' | 'testing' | 'devops' | 'methodologies' | 'architecture' | 'ai';

/**
 * Отдельная технология внутри категории
 *
 * Renamed from `Technology` (review finding #2, 2026-10-17): a structurally
 * different record also called `Technology` lives in `entities/Technology`
 * (the /admin/technologies catalog) — the Skill-side type now carries the
 * entity prefix so the two can never be mixed silently.
 *
 * E2 §4.3: skills are name-backed; legacy `techKey` / `invertInDarkOverride`
 * fields are gone from the domain and write contract.
 */
export interface SkillTechnology {
  /** Название технологии (например, "React", "Node.js"); server contract 1–48 */
  name?: string;
  /** Нормализованный источник иконки (media URL / http(s) / data URI; seed — asset URL) */
  iconSvg?: string;
  /** Инвертировать ли иконку в тёмной теме (для светлых логотипов) */
  invertInDark?: boolean;
  /** CSS filter для раскраски монохромных иконок (read-only display, never written) */
  iconFilter?: string;
}

/**
 * Данные категории навыков
 */
export interface SkillCategoryData {
  /** Идентификатор категории */
  category: SkillCategory;
  /** Отображаемое название категории (EN-строка, не i18n — A4) */
  categoryName: string;
  /** Список технологий в категории */
  technologies: SkillTechnology[];
}
