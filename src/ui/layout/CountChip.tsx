/**
 * The total of a resource beside its link in the sidebar, where the project asked for it
 * (`list.count`). It reads one record of the unfiltered list for the total the backend sends with
 * it, and reads again each time the list opens. A create or a delete made in the console
 * invalidates the lists of its resource, this one among them.
 */
import { useEffect, useRef } from 'react'
import { useList } from '@refinedev/core'
import { useI18n } from '@/engine'

export function CountChip({ resource, open }: { resource: string; open: boolean }) {
  const { t, locale } = useI18n()
  const { data, refetch } = useList({
    resource,
    pagination: { current: 1, pageSize: 1, mode: 'server' },
    // A menu without a number is not a failure to announce.
    errorNotification: false
  })

  const wasOpen = useRef(open)
  useEffect(() => {
    if (open && !wasOpen.current) void refetch()
    wasOpen.current = open
  }, [open, refetch])

  const total = data?.total
  if (typeof total !== 'number') return null
  return (
    <span className="ml-auto shrink-0 rounded-full bg-muted px-1.5 text-xs font-medium tabular-nums text-muted-foreground">
      <span aria-hidden>{new Intl.NumberFormat(locale).format(total)}</span>
      <span className="sr-only">{t('nav.count', { count: total })}</span>
    </span>
  )
}
