/**
 * The explanation of a field behind an info icon beside its label. Pointer and keyboard focus open
 * it, Escape closes it, and so does a tap elsewhere.
 */
import { useState } from 'react'
import { Info } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/ui/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { useT } from '@/engine'

/** `label` is the text of the field's label: the icon is named after it. */
export function FieldHint({ hint, label, className }: { hint: string; label: string; className?: string }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger
          type="button"
          aria-label={t('field.hint', { field: label })}
          // The tooltip of Radix closes on a press and ignores the touch: without this a tap would
          // never show the text.
          onClick={(e) => {
            e.preventDefault()
            setOpen(true)
          }}
          className={cn(
            'inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            className
          )}
        >
          <Info className="size-3.5" aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent>{t(hint)}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
