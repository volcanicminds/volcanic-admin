/**
 * @volcanicminds/admin — engine (headless, UI-agnostic).
 * Public surface: manifest spec types, interpreter, providers, registry, i18n.
 * The engine never imports the `ui/` layer.
 */
export * from './types/manifest.js'
export * from './types/model.js'

export { interpretManifest, toRefineResources } from './interpreter.js'
export { interpolatePath, fillsPath, canRunOn, matchVisibleWhen, actionsByTarget } from './actions.js'
export { mergeManifest, deepMerge } from './merge.js'
export type {
  ManifestOverrides,
  ResourceOverride,
  FieldOverride,
  CapabilityOverride,
  FieldMap
} from './merge.js'
export type { StatusTransition, StatusWorkflow } from './workflow.js'
export { buildMagicQuery, searchFilter, readTotal } from './magic-query.js'

export { createVolcanicDataProvider } from './providers/data.js'
export type { VolcanicDataProviderOptions, AuthMode } from './providers/data.js'
export { createApiRequest, UNREACHABLE } from './providers/http.js'
export { useRefineI18n } from './providers/i18n.js'
export type { ApiRequest, ApiRequestOptions } from './providers/http.js'
export { PLANE_ENDPOINTS, MANIFEST_PATH } from './auth/endpoints.js'
export type { Plane } from './auth/endpoints.js'

export { createVolcanicAuthProvider } from './providers/auth.js'
export type { VolcanicAuthOptions } from './providers/auth.js'
export { tokenStore } from './auth/tokenStore.js'
export { createVolcanicAuthClient, FLOW_ENDING_CODES } from './auth/client.js'
export { captureReturn, takeReturn, safePath, withoutForeignTarget } from './auth/returnCode.js'
export type { ExternalReturn } from './auth/returnCode.js'
export { refusalText } from './auth/refusals.js'
export type { AuthFailure } from './auth/refusals.js'
export { createStepUpBroker, adoptStepUp } from './auth/stepUp.js'
export type { StepUpBroker, StepUpHandler } from './auth/stepUp.js'
export type {
  AuthClient,
  AuthData,
  FlowAnswer,
  FlowChallenge,
  FlowOption,
  FlowOptions,
  FlowPending,
  MfaSetup,
  VolcanicAuthClientOptions
} from './auth/client.js'
export { AuthClientProvider, useAuthClient } from './auth/context.js'

export {
  createVolcanicAccessControlProvider,
  rolesStore,
  canAccessResource,
  canReachResource
} from './providers/accessControl.js'

export { TenantProvider, useTenant, tenantStore, primeTenantStore, storedTenant } from './providers/tenant.js'
export type { TenantOption } from './providers/tenant.js'

export {
  createOverrideRegistry,
  RegistryProvider,
  useRegistry
} from './registry.js'
export type { OverrideRegistry, OverrideKind } from './registry.js'

export { I18nProvider, useI18n, useT, translate, hasTranslation, defaultDictionaries } from './i18n.js'
export { systemDictionaries } from './systemDictionaries.js'
export type { Dictionary, Dictionaries } from './i18n.js'

export {
  NOTICES_PATH,
  SEEN_BATCH,
  composeNotice,
  formatNoticeValue,
  isNoticeList,
  loadNotices,
  markNoticesSeen,
  noticeVars,
  sortNotices
} from './notices.js'
export type { Notice, NoticeLevel, NoticeList, NoticeRequest, NoticeTranslator } from './notices.js'

export { classifyBackendError } from './providers/errors.js'
export type { ClassifiedError } from './providers/errors.js'

export {
  ManifestProvider,
  useModel,
  useResourceModel
} from './manifest.js'
export type { ManifestSource, ManifestProviderProps } from './manifest.js'
