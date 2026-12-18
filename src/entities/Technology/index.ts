// ============================================
// Technology Entity - Public API
// ============================================

export type { Technology, TechnologyRootState } from './model/types/types';

// Constants (seed = verbatim TECH_ICONS move, D3; test/Storybook fixture only)
export { TECHNOLOGIES_SEED, seedTechnologies } from './model/constants/constants';

// Zod schemas (feature form-factory base)
export { TechnologySchema, TechnologiesEnvelopeSchema } from './model/schemes/schema';
export type { TechnologiesEnvelope } from './model/schemes/schema';

// Slice (E2 §4.1: server-backed read model; the reducer itself is injected
// deep in storeReducers)
export { setAll, technologiesReducer } from './model/slices/technologiesSlice';

// Selectors
export { selectAllTechnologies, selectTechnologyKeys } from './model/selectors/selectors';

// Adapters (public DTO ↔ domain / admin write DTOs)
export { adaptTechnology, isTechnologyUrl, toTechnologyUpsertDto } from './lib/adapters';
export type { TechnologyReadDto } from './lib/adapters';

// Utils
export { resolveTechIcons } from './lib/utils';
