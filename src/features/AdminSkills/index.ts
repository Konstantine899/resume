// ============================================
// AdminSkills feature — Public API
// ============================================
//
// Consumed by the lazy /admin/skills page (WU-5) and by pages/Home's
// selectors (deep import). The showcase feature `features/Skills` must
// import ONLY entities/Skill: feature→feature imports are banned by FSD
// (R-4).
//
// Barrel hygiene: this barrel only carries what `src/` actually imports
// THROUGH it — selectors and storage helpers were dropped (HomePage
// deep-imports model/selectors; storage was retired with the server-backed
// slice, E2 §4.3).

export { selectAllSkillsData } from './model/selectors/selectors';
// WU-5: the editor UI — consumed by the lazy /admin/skills page only
// (resume-lazy-rhf-chunk: RHF must never reach the showcase bundle).
export { SkillCategoryForm } from './ui/SkillCategoryForm/SkillCategoryForm';
export { SkillsEditorList } from './ui/SkillsEditorList/SkillsEditorList';
export { TechnologyForm } from './ui/TechnologyForm/TechnologyForm';
