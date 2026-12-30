/**
 * Generated create/edit form. Builds sections from the resource model's
 * `formSections` and submits only the fields the form actually manages (so the
 * payload matches the body schema, not the whole fetched record).
 */
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useForm } from '@refinedev/react-hook-form'
import { useBack, useDataProvider, useInvalidate, useNavigation } from '@refinedev/core'
import { useLocation } from 'react-router'
import { toast } from 'sonner'
import { ArrowLeft, X, Save, AlertCircle } from 'lucide-react'
import { Button } from '@/ui/components/ui/button'
import { Label } from '@/ui/components/ui/label'
import { FieldHint } from '@/ui/components/FieldHint'
import { Card, CardContent, CardHeader, CardTitle } from '@/ui/components/ui/card'
import { UnsavedChangesGuard } from '@/ui/components/UnsavedChangesGuard'
import { useT, interpolatePath } from '@/engine'
import type { ResourceModel, ResolvedField } from '@/engine'
import { FieldInput, fieldSeed, formFieldName } from '@/ui/widgets/inputs'
import { uploadFiles, pendingFiles } from '@/ui/widgets/upload/rest'
import { CLONE_STATE_KEY } from './cloneSeed'
import { DetailActions, RecordMeta, recordTitle } from './detail'
import { formPayload, formSectionsFor, hasUpload, versionCondition } from './formFields'
import { detailColumns, sectionGridClass, fieldSpanClass, PAGE_BAR } from './layout'
import { useRecordDocumentTitle } from './documentTitle'

interface AutoFormProps {
  model: ResourceModel
  action: 'create' | 'edit'
  /** Explicit record id (singletons pass a fixed id; otherwise inferred from route). */
  id?: string
  /** Singleton edits target a fixed path with no :id. */
  redirect?: 'list' | 'show' | false
  title: string
}

function defaultsFor(fields: ResolvedField[]): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const f of fields) out[formFieldName(f)] = fieldSeed(f)
  return out
}

export function AutoForm({ model, action, id, redirect = 'list', title }: AutoFormProps) {
  const t = useT()
  const formId = useId()
  const invalidate = useInvalidate()
  const back = useBack()
  const dataProvider = useDataProvider()
  const { list, show, edit } = useNavigation()
  const location = useLocation()
  const [serverError, setServerError] = useState<string | null>(null)
  // Bridges the created record from refine's mutation callbacks to onValid.
  // onFinish resolves before onMutationSuccess fires and (in this refine version)
  // returns undefined, so onValid awaits this instead — resolved with the record
  // on success, or null on error. Set per-submit right before onFinish.
  const createdResolverRef = useRef<((rec: Record<string, unknown> | null) => void) | null>(null)
  const sections = formSectionsFor(model.formSections, action)
  const editableFields = sections.flatMap((s) => s.fields)

  // A "Clone" navigation from the show view carries the source record's writable
  // values in router state; on create we layer them over the field defaults.
  const cloneSeed =
    action === 'create'
      ? (location.state as Record<string, unknown> | null)?.[CLONE_STATE_KEY]
      : undefined

  const {
    refineCore: { onFinish, formLoading, query },
    handleSubmit,
    control,
    reset,
    getValues,
    formState
  } = useForm({
    refineCoreProps: {
      resource: model.spec.name,
      action,
      id,
      // We navigate manually after a successful save (create uploads staged images
      // first; both modes must disarm the unsaved-changes guard before leaving), so
      // refine's own redirect is disabled and driven from onValid instead.
      redirect: false,
      // Hand the created record (or null on failure) to onValid so it can upload
      // staged images. The payload shape varies by refine version: sometimes
      // `{ data: record }`, sometimes the record directly — accept either.
      onMutationSuccess: (data) => {
        const raw = data as { data?: Record<string, unknown> } | Record<string, unknown>
        const rec = (raw as { data?: Record<string, unknown> })?.data ?? raw
        createdResolverRef.current?.(rec && typeof rec === 'object' ? (rec as Record<string, unknown>) : null)
      },
      onMutationError: (error) => {
        createdResolverRef.current?.(null)
        // The record in the cache is the old one: read again the next time the page opens. Not now,
        // or the fresh values would replace what the person wrote.
        if ((error as { code?: string } | null)?.code === 'VERSION_CONFLICT' && id) {
          void invalidate({
            resource: model.spec.name,
            id,
            invalidates: ['detail'],
            invalidationFilters: { refetchType: 'none' }
          })
        }
      },
      // Singletons fetch/update on the base path (no :id) — see data provider.
      meta: model.spec.singleton ? { singleton: true } : undefined
    },
    defaultValues:
      action === 'create'
        ? { ...defaultsFor(editableFields), ...((cloneSeed as Record<string, unknown>) ?? {}) }
        : undefined
  })

  // Browser tab title on edit: "<singular label> <record title>" once the record
  // loads. Create keeps the route-level handler's "New <label>" title (no record).
  const record = query?.data?.data
  // The only screen of the record: it carries what the show view would (see detail.tsx).
  const isDetail = action === 'edit' && model.detail === 'edit'
  useRecordDocumentTitle(model, record, action === 'edit')

  // refine copies the fetched record into the form with setValue, which leaves the
  // defaults empty: every loaded value then reads as an edit, and the unsaved-changes
  // guard fires on a form nobody touched. The record becomes the baseline instead.
  // This effect runs after refine's own (declared inside useForm, above), so
  // getValues() already holds the record.
  useEffect(() => {
    if (action === 'edit' && record) reset(getValues())
  }, [action, record, reset, getValues])

  // Image/file fields that upload out-of-band to their own endpoints: excluded
  // from the body, and (on create) the source of files staged in the widget.
  const uploadFields = editableFields.filter(hasUpload)

  // Unsaved-changes guard: warn before leaving a dirty form. Only in-app link
  // clicks and hard navigation are intercepted (see UnsavedChangesGuard); the
  // programmatic redirects below and the Cancel button navigate freely.
  const isDirty = formState.isDirty
  const shouldBlock = useCallback(() => isDirty, [isDirty])

  // Post-save navigation, honouring the configured redirect. With no redirect
  // target (singletons) it marks the form pristine so the guard disarms and stays.
  const navigateAfterSave = (savedId: unknown, values: Record<string, unknown>) => {
    // A resource without a detail page goes back to its list instead.
    if (redirect === 'show' && savedId != null && model.hasShow) show(model.spec.name, String(savedId))
    else if (redirect === 'show' && isDetail) reset(values)
    else if (redirect === 'list' || redirect === 'show') list(model.spec.name)
    else reset(values)
  }

  // Valid submit: build the payload and save. On failure the mutation resolves
  // without a record (or the promise throws) and refine surfaces the error; either
  // way we stay on the form (guard still armed) so the work is never lost.
  const onValid = async (values: Record<string, unknown>) => {
    const payload = {
      ...formPayload(editableFields, values, action),
      ...(action === 'edit' ? versionCondition(model.fields, record) : {})
    }
    setServerError(null)
    // Arm the bridge before submitting; a mutation callback resolves it.
    let resolveSaved!: (rec: Record<string, unknown> | null) => void
    const savedPromise = new Promise<Record<string, unknown> | null>((res) => {
      resolveSaved = res
      // Safety net: if neither mutation callback fires, don't hang the flow.
      setTimeout(() => res(null), 8000)
    })
    createdResolverRef.current = resolveSaved
    try {
      await onFinish(payload)
      // onFinish resolves before the mutation callbacks fire, so wait for the saved
      // record they hand back (null on error → stay put, refine showed the error).
      const saved = await savedPromise
      if (!saved) return
      const savedId = saved.id ?? id

      // On create the upload widgets staged their files (no id existed yet); now the
      // record exists, upload them, then land on the detail view to confirm.
      if (action === 'create') {
        const staged = uploadFields
          .map((f) => ({ f, files: pendingFiles(values[formFieldName(f)]) }))
          .filter((u) => u.files.length > 0)
        if (staged.length > 0 && savedId != null) {
          try {
            for (const u of staged) {
              await uploadFiles(dataProvider(), interpolatePath(u.f.image!.endpoints!.upload!.path, { id: savedId }), u.files)
            }
          } catch {
            // Record created but some images failed: go to its edit view so the user
            // can retry the upload instead of re-submitting create (which duplicates).
            toast.error(t('upload.partialFail'))
            edit(model.spec.name, String(savedId))
            return
          }
          // Everything saved: open the record (its images are visible there).
          if (model.detail === 'edit') edit(model.spec.name, String(savedId))
          else if (model.hasShow) show(model.spec.name, String(savedId))
          else list(model.spec.name)
          return
        }
      }

      navigateAfterSave(savedId, values)
    } catch (e) {
      setServerError((e as { message?: string })?.message || t('form.saveError'))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      createdResolverRef.current = null
    }
  }

  // Invalid submit: fields are highlighted by their Controllers; bring the first
  // error into view so the user sees what to fix instead of a silent no-op.
  const onInvalid = () => {
    setServerError(null)
    setTimeout(() => {
      document
        .querySelector('form p.text-destructive')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 0)
  }

  const submit = handleSubmit(onValid, onInvalid)

  return (
    <div className="space-y-6">
      {/* In-app navigation while the form is dirty gets a styled confirm modal
          instead of the browser's native prompt. */}
      <UnsavedChangesGuard shouldBlock={shouldBlock} />

      {/* Title + Cancel/Save pinned while the form scrolls; mirrors the show view. */}
      <div className={`${PAGE_BAR.top} flex items-center justify-between gap-4`}>
        <h1 className="text-2xl font-semibold">{(isDetail && recordTitle(model, record)) || title}</h1>
        <div className="flex flex-wrap justify-end gap-2">
          {isDetail && !isDirty ? (
            // Offered on an untouched form only: an action reads the record again, over the edits.
            <>
              <Button type="button" variant="outline" onClick={() => list(model.spec.name)}>
                <ArrowLeft /> {t('action.back')}
              </Button>
              <DetailActions model={model} record={record} id={id} />
            </>
          ) : (
            // Cancel: discards the in-progress edit and returns where we came from, or to the
            // record as it was where there is no other screen of it. It navigates
            // programmatically, so the unsaved-changes guard (which only intercepts link
            // clicks) lets it through.
            <Button type="button" variant="outline" disabled={formLoading} onClick={() => (isDetail ? reset() : back())}>
              <X /> {t('action.cancel')}
            </Button>
          )}
          <Button type="submit" form={formId} disabled={formLoading}>
            <Save /> {formLoading ? '…' : t('action.save')}
          </Button>
        </div>
      </div>

      {/* The actions above stay out of the form: the forms of their dialogs would submit this one. */}
      {isDetail && record && <RecordMeta record={record} />}

      <form id={formId} onSubmit={submit} className="space-y-6">
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        {sections.map((section) => {
          const cols = detailColumns(section.columns ?? model.formColumns)
          return (
          <Card key={section.group}>
            {section.group !== 'default' && (
              <CardHeader>
                <CardTitle className="text-base">{t(section.label ?? `group.${section.group}`)}</CardTitle>
              </CardHeader>
            )}
            <CardContent className={`${sectionGridClass(cols)} pt-6`}>
              {section.fields.map((field) => {
                const label = t(field.label ?? `field.${model.spec.name}.${field.name}`)
                return (
                  <div key={field.name} className={fieldSpanClass(field, cols)}>
                    <div className="mb-1.5 flex items-center gap-1">
                      <Label id={`${formId}${field.name}-label`} htmlFor={`${formId}${field.name}`}>
                        {label}
                        {!field.readOnly && (field.required || field.validation?.required) && (
                          <span className="ml-0.5 text-destructive">*</span>
                        )}
                      </Label>
                      {field.hint && <FieldHint hint={field.hint} label={label} className="-my-1.5" />}
                    </div>
                    <FieldInput id={`${formId}${field.name}`} field={field} control={control} t={t} />
                  </div>
                )
              })}
            </CardContent>
          </Card>
          )
        })}
      </form>
    </div>
  )
}
