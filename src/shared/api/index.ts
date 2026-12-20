// ============================================
// shared/api — RTK Query Public API
// ============================================

export {
  apiSlice,
  baseQuery,
  baseQueryWithReauth,
  reauthBaseQuery,
  PUBLIC_QUERY_SUBSCRIPTION_OPTIONS,
} from './apiSlice';
export * from './authToken';
export { extractProblemDetails, getRequestId } from './problem';
export type {
  AboutContentDto,
  ContactContentDto,
  ContactMessageAdminDto,
  ContactMessageAdminStatus,
  CreateContactMessageInput,
  JobCreateDto,
  JobUpdateDto,
  ListContactMessagesQuery,
  ProblemDetails,
  ProjectCreateDto,
  ProjectUpdateDto,
  PublicAboutDto,
  PublicJobDto,
  PublicLocalizedText,
  PublicProjectDto,
  PublicSkillCategoryDto,
  PublicSkillTechnologyDto,
  PublicTechnologyDto,
  SiteSettingsDto,
  SkillCategoryUpsertDto,
  TechnologyUpsertDto,
  UpdateAboutContentInput,
  AuthCredentials,
  AuthTokenResponse,
  AuthUser,
} from './types';
