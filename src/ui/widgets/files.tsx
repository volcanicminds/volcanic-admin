/**
 * The files of a `file` field as a list: a small preview where the browser can draw the media, an
 * icon where it cannot (a HEIC photo, a PDF), the name, the type and the weight, a download link.
 * Shared by the read-only views and by the upload widget.
 */
import { useState, type ImgHTMLAttributes, type ReactNode } from 'react'
import { useApiUrl } from '@refinedev/core'
import { Download, FileText } from 'lucide-react'
import { buttonVariants } from '@/ui/components/ui/button'
import { absoluteUrl, cn } from '@/lib/utils'
import type { WidgetProps } from './types'

export interface FileItem {
  id: string
  url: string
  name: string
  /** Mime type, when the record says it. */
  type?: string
  /** Bytes, when the record says it. */
  size?: number
  /** Set on a file staged during create; uploaded once the record exists. */
  _file?: File
}

/** The last segment of the address, for a record that keeps no name. */
export function nameOf(url: string): string {
  if (/^(data|blob):/.test(url)) return ''
  const last = url.split(/[?#]/)[0].split('/').pop() ?? ''
  try {
    return decodeURIComponent(last)
  } catch {
    return last
  }
}

/** The value of a `file` field, one address or one object or a list of either, as items. */
export function fileItems(value: unknown): FileItem[] {
  return (Array.isArray(value) ? value : [value]).flatMap((it: any, i): FileItem[] => {
    const url = typeof it === 'string' ? it : it?.url
    if (!url) return []
    return [
      {
        id: String(it.id ?? i),
        url,
        name: it.name ?? it.filename ?? nameOf(url),
        type: it.type ?? it.mimeType ?? it.mimetype,
        size: it.size,
        _file: it._file
      }
    ]
  })
}

const extension = (name: string) => /\.([a-z0-9]{1,8})$/i.exec(name)?.[1]?.toLowerCase()

const IMAGES = /^(png|jpe?g|gif|webp|avif|svg|bmp|ico|heic|heif|tiff?)$/

/** Whether to try and draw the file: not every browser can (HEIC), `Picture` covers the refusal. */
export function isImage({ name, type }: Pick<FileItem, 'name' | 'type'>): boolean {
  return type ? type.startsWith('image/') : IMAGES.test(extension(name) ?? '')
}

/** `PDF`, `HEIC`: the extension people know, else the mime subtype. */
export function typeLabel({ name, type }: Pick<FileItem, 'name' | 'type'>): string {
  return (extension(name) ?? type?.split('/')[1] ?? '').toUpperCase()
}

export function formatSize(bytes: number): string {
  const [value, unit] = bytes < 1e3 ? [bytes, 'B'] : bytes < 1e6 ? [bytes / 1e3, 'kB'] : [bytes / 1e6, 'MB']
  return `${value.toLocaleString(undefined, { maximumFractionDigits: 1 })} ${unit}`
}

/** An image, or its fallback once the browser refuses to draw it. */
export function Picture({ fallback, ...img }: ImgHTMLAttributes<HTMLImageElement> & { fallback: ReactNode }) {
  // The refused address, not a flag: another image in the same place gets its own try.
  const [refused, setRefused] = useState<string>()
  if (refused === img.src) return <>{fallback}</>
  return <img {...img} onError={() => setRefused(img.src)} />
}

export function FileIcon({ className }: { className?: string }) {
  return (
    <span className={cn('flex shrink-0 items-center justify-center bg-muted text-muted-foreground', className)}>
      <FileText aria-hidden className="size-5" />
    </span>
  )
}

export function DownloadLink({ item, src, t }: { item: Pick<FileItem, 'name'>; src: string; t: WidgetProps['t'] }) {
  return (
    <a
      href={src}
      // The browser honours the name on its own origin only: elsewhere the file opens in a tab.
      download={item.name || true}
      target="_blank"
      rel="noopener noreferrer"
      title={t('upload.download')}
      aria-label={`${t('upload.download')} ${item.name}`.trim()}
      className={buttonVariants({ variant: 'ghost', size: 'icon' })}
    >
      <Download />
    </a>
  )
}

export function FileList({
  items,
  t,
  action
}: {
  items: FileItem[]
  t: WidgetProps['t']
  /** Drawn after the download link of each file. */
  action?: (item: FileItem, index: number) => ReactNode
}) {
  const apiUrl = useApiUrl()
  const icon = <FileIcon className="size-10 rounded" />
  return (
    <ul className="divide-y rounded-md border">
      {items.map((item, i) => {
        const src = absoluteUrl(apiUrl, item.url)
        const about = [typeLabel(item), item.size != null && formatSize(item.size)].filter(Boolean).join(' · ')
        return (
          <li key={item.id} className="flex items-center gap-3 p-2">
            {isImage(item) ? (
              <Picture src={src} alt="" className="size-10 shrink-0 rounded object-cover" fallback={icon} />
            ) : (
              icon
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate" title={item.name}>
                {item.name || t('upload.unnamed')}
              </span>
              {about && <span className="block text-xs text-muted-foreground">{about}</span>}
            </span>
            {!item._file && <DownloadLink item={item} src={src} t={t} />}
            {action?.(item, i)}
          </li>
        )
      })}
    </ul>
  )
}
