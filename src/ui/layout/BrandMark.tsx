import { cn } from '@/lib/utils'
import volcanicMark from '@/assets/volcanicminds-square.svg'

interface BrandMarkProps {
  /** The name a project gave its console; `undefined` when it gave none. */
  appName?: string
  /** What a screen reader says, where the name is not written next to the mark. */
  label?: string
  className?: string
}

/**
 * The mark of a console with no logo of its own: the initial of the project's name, or the Volcanic
 * Minds logo when the project gave no name either. Another project's name never sits under it.
 */
export function BrandMark({ appName, label, className }: BrandMarkProps) {
  if (!appName) return <img src={volcanicMark} alt={label ?? ''} className={cn('shrink-0', className)} />
  return (
    <div
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('flex shrink-0 items-center justify-center bg-primary font-bold text-primary-foreground', className)}
    >
      {appName.charAt(0).toUpperCase()}
    </div>
  )
}
