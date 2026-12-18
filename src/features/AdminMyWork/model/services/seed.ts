// ============================================
// Projects seed — test/Storybook fixture ONLY (E2 §4.2)
// ============================================
//
// Production no longer hydrates from the seed (projects come from
// GET /public/projects). The seed IS the live `PROJECTS` constant, returned
// as a FRESH DEEP COPY for tests and Storybook: RTK auto-freezes state, and
// without the copy the store would freeze the shared constant's nested
// objects too. JSON round-trip — the data is JSON-safe by contract.

import type { Project } from '@/entities/Project';
import { PROJECTS } from '@/entities/Project';

export const createProjectsSeed = (): Project[] =>
  PROJECTS.map((project): Project => JSON.parse(JSON.stringify(project)));
