// ============================================
// AdminContact (Contact CRUD admin side) — Public API
// ============================================
//
// NOTE (FSD, §8): only `pages` and this feature itself may import this
// API — `features → features` is banned, so `features/Contact` never
// touches it (the vitrina receives content as a prop from HomePage).
//
// E2 §4.5: the slice is server-backed (read model populated by
// `getContactContent` or `setDocument`); the legacy localStorage persistence
// service and client-side CRUD/reset actions were removed. `createContactSeed`
// stays as a test/Storybook fixture only (never imported by production paths).

export { createContactSeed } from './model/services/seed';
export { ContactEditorForm } from './ui/ContactEditorForm/ContactEditorForm';
export type { ContactEditorFormProps } from './ui/ContactEditorForm/ContactEditorForm';
