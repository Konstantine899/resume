// ============================================
// AdminAbout (About CRUD admin side) — Public API
// ============================================
//
// NOTE (FSD, §8): only `pages` and this feature itself may import this
// API — `features → features` is banned, so `features/About` never
// touches it (the vitrina receives content as a prop from HomePage).
//
// E2 §4.6: the slice is server-backed (read model populated by
// `getPublicAbout` or `setDocument`); the legacy localStorage persistence
// service and client-side CRUD/reset actions were removed. `createAboutSeed`
// stays as a test/Storybook fixture only (never imported by production paths).

export { createAboutSeed } from './model/services/seed';
export { AboutEditorList } from './ui/AboutEditorList/AboutEditorList';
// admin-about-table WU-15: `AboutEditorListProps` is NOT re-exported — zero
// consumers outside the feature (the component file still exports it per the
// repo-wide React convention; type re-exports are for CONSUMED types only).
