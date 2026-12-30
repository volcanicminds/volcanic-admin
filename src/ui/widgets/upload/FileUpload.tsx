/**
 * The default widget of a `file` field: upload by button, drop or paste, and the list of the files.
 *
 * Real mode (the field declares `image.endpoints.upload` and the record exists): each operation
 * calls its endpoint at once. Deferred mode (create, no id yet): the files are staged on the value
 * and AutoForm uploads them once the record is saved. With no upload endpoint there is nowhere to
 * send a file, so the field is its list and nothing else.
 */
import { useEffect, useRef, useState } from 'react'
import { useDataProvider, useInvalidate, useResource } from '@refinedev/core'
import { useParams } from 'react-router'
import { toast } from 'sonner'
import { Upload, X } from 'lucide-react'
import { Button } from '@/ui/components/ui/button'
import { cn } from '@/lib/utils'
import { interpolatePath } from '@/engine'
import { groupAria } from '../aria'
import { FileList, fileItems, type FileItem } from '../files'
import type { WidgetProps } from '../types'
import { sendJson, uploadFiles } from './rest'

const sig = (value: unknown) =>
  fileItems(value)
    .map((it) => `${it.id}:${it.url}`)
    .join('|')

export function FileUpload({ field, value, onChange, disabled, aria, t }: WidgetProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const dataProvider = useDataProvider()
  const { id } = useParams()
  const invalidate = useInvalidate()
  const { identifier } = useResource()
  const [items, setItems] = useState<FileItem[]>(() => fileItems(value))
  const [busy, setBusy] = useState(false)
  const [dragOver, setDragOver] = useState(false)

  const { endpoints, multiple, maxSize, accept } = field.image ?? {}
  const canUpload = Boolean(endpoints?.upload) && !disabled
  const canRemove = !disabled && (id ? Boolean(endpoints?.remove) : true)

  // The record loaded or changed elsewhere: its list wins over the one on screen.
  const current = sig(value)
  useEffect(() => {
    setItems(fileItems(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current])

  const stage = (next: FileItem[]) => {
    setItems(next)
    onChange(multiple ? next : (next[0] ?? null))
  }

  /** One call at a time, with its failure said: true when it went through. */
  const call = async (work: () => Promise<void>) => {
    setBusy(true)
    try {
      await work()
      if (identifier) invalidate({ resource: identifier, invalidates: ['list', 'detail'] })
    } catch (e) {
      toast.error((e as Error)?.message || t('upload.failed'))
    } finally {
      setBusy(false)
    }
  }

  const add = async (picked: File[]) => {
    if (!canUpload || busy || !picked.length) return
    const files = (multiple ? picked : picked.slice(0, 1)).filter((f) => !maxSize || f.size <= maxSize)
    if (files.length < (multiple ? picked.length : 1)) toast.error(t('upload.tooLarge'))
    if (!files.length) return
    if (!id) {
      const staged = files.map((file) => ({
        id: crypto.randomUUID(),
        url: URL.createObjectURL(file),
        name: file.name,
        type: file.type,
        size: file.size,
        _file: file
      }))
      stage(multiple ? [...items, ...staged] : staged)
      return
    }
    await call(async () => {
      const answer = await uploadFiles(dataProvider(), interpolatePath(endpoints!.upload!.path, { id }), files)
      // The whole list, the record that holds it, or the one file just written.
      const sent = fileItems(answer?.[field.name] ?? answer)
      if (sent.length) setItems(multiple && !Array.isArray(answer?.[field.name] ?? answer) ? [...items, ...sent] : sent)
    })
  }

  const remove = async (item: FileItem) => {
    if (busy) return
    const next = items.filter((it) => it !== item)
    if (!id) {
      if (item._file) URL.revokeObjectURL(item.url)
      stage(next)
      return
    }
    await call(async () => {
      const { method, path } = endpoints!.remove!
      await sendJson(dataProvider(), method, interpolatePath(path, { id, fileId: item.id }))
      setItems(next)
    })
  }

  return (
    <div
      {...groupAria(aria)}
      aria-busy={busy}
      className="space-y-2"
      onPaste={(e) => {
        const files = Array.from(e.clipboardData.files)
        if (!canUpload || !files.length) return
        e.preventDefault()
        void add(files)
      }}
    >
      {items.length > 0 ? (
        <FileList
          items={items}
          t={t}
          action={(item) =>
            canRemove && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={busy}
                title={t('action.remove')}
                aria-label={`${t('action.remove')} ${item.name}`.trim()}
                onClick={() => void remove(item)}
              >
                <X />
              </Button>
            )
          }
        />
      ) : (
        !canUpload && <span className="text-muted-foreground">—</span>
      )}
      {canUpload && (
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragOver(false)
            void add(Array.from(e.dataTransfer.files))
          }}
          className={cn(
            'flex flex-wrap items-center gap-3 rounded-md border border-dashed bg-muted/30 p-3 transition-colors',
            dragOver && 'border-primary bg-primary/5'
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept={accept?.join(',')}
            multiple={multiple}
            hidden
            onChange={(e) => {
              const files = Array.from(e.target.files ?? [])
              // The same file picked twice in a row has to count twice.
              e.target.value = ''
              void add(files)
            }}
          />
          <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => inputRef.current?.click()}>
            <Upload /> {t('upload.button')}
          </Button>
          <span className="text-xs text-muted-foreground">{t(id ? 'upload.hint' : 'upload.deferredHint')}</span>
        </div>
      )}
    </div>
  )
}
