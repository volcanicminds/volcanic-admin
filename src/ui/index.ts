/**
 * @volcanicminds/admin — ui (shadcn/ui implementation of the engine model).
 * Consumes the engine; the engine never imports this layer.
 */
export { AdminLayout } from './layout/AdminLayout'
export { Sidebar } from './layout/Sidebar'
export { TenantSwitcher } from './layout/TenantSwitcher'
export { LoginView } from './views/LoginView'
export { ForgotPasswordView } from './views/ForgotPasswordView'
export { ResetPasswordView } from './views/ResetPasswordView'
export { DashboardView } from './views/DashboardView'
export { AccountView } from './views/AccountView'
export { NoticesProvider, useNotices } from './notices/NoticesProvider'
export { NoticesDialog } from './notices/NoticesDialog'
export { NoticesView } from './notices/NoticesView'

export { resourceRouteElements } from './generators/routes'
export { ListView } from './generators/ListView'
export { ListTable } from './generators/ListTable'
export { ListCards } from './generators/ListCards'
export { ListIO } from './generators/ListIO'
export { ShowView } from './generators/ShowView'
export { AutoForm } from './generators/AutoForm'
export { SingletonView } from './generators/SingletonView'

export { FieldInput, formFieldName } from './widgets/inputs'
export { FieldCell, FieldValue } from './widgets/display'
export { ReferenceSelect } from './widgets/ReferenceSelect'
export type { WidgetProps } from './widgets/types'
export { groupAria, type FieldAria } from './widgets/aria'
export { ImageSingle, GalleryReorder } from './widgets/upload'
export { defaultWidgets } from './widgets/defaults'
export { defaultActions } from './actions/defaults'
export { TenantDestroy } from './actions/TenantDestroy'
export type { ActionComponentProps } from './actions/types'
export { RichTextWidget } from './widgets/richtext'
export { TagsWidget, TagsMenu } from './widgets/tags'
export type { OptionGroup, Taxonomy, TagSuggestion } from './widgets/tags'

export { ConfirmDialog } from './components/ConfirmDialog'
export type { ConfirmDialogProps } from './components/ConfirmDialog'
export { StepUpDialog } from './components/StepUpDialog'
export { UnsavedChangesGuard } from './components/UnsavedChangesGuard'
export { ImagePreviewDialog } from './components/ImagePreviewDialog'
export type { ImagePreviewDialogProps } from './components/ImagePreviewDialog'

export { notificationProvider } from './notification'
export { Toaster } from './components/ui/sonner'

export { AdminConfigProvider, useAdminConfig } from './config'
export type { AdminNavItem, AdminBranding } from './config'

export { ThemeProvider, useTheme } from './theme'
export type { ThemeMode } from './theme'
