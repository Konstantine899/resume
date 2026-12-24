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
export {
  extractProblemDetails,
  formatProblemDetails,
  getRequestId,
  problemStatusI18nKey,
  problemToastMessage,
} from './problem';
export type {
  AboutContentDto,
  ContactContentDto,
  ContactMessageAdminDto,
  ContactMessageAdminStatus,
  ContactMessagePatchStatus,
  ContactMessagesPageDto,
  ContentImportInput,
  CreateContactMessageInput,
  ImportCounts,
  ImportCreatedUpdatedIds,
  ImportEntityCounts,
  ImportIssue,
  ImportResult,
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
  SiteSettingsUpdateInput,
  SkillCategoryUpsertDto,
  TechnologyUpsertDto,
  UpdateAboutContentInput,
  UserLanguage,
  UserTheme,
  AuthCredentials,
  AuthTokenResponse,
  AuthUser,
} from './types';
