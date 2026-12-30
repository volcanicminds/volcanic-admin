/** What ties a control to the text around it, spread on the element that takes the focus. */
export interface FieldAria {
  /** The `htmlFor` of the label, whose own id is `<id>-label`. */
  id: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

/** The same for a widget made of several controls: one group, named by the field's label. */
export function groupAria(aria?: FieldAria) {
  if (!aria) return {}
  return {
    role: 'group',
    id: aria.id,
    'aria-labelledby': `${aria.id}-label`,
    'aria-describedby': aria['aria-describedby']
  }
}

/** The aria of a control whose help and error texts are drawn as `<id>-help` and `<id>-error`. */
export function fieldAria(id: string, texts: { help?: boolean; error?: boolean }): FieldAria {
  const described = [texts.help && `${id}-help`, texts.error && `${id}-error`].filter(Boolean).join(' ')
  return {
    id,
    ...(texts.error ? { 'aria-invalid': true } : {}),
    ...(described ? { 'aria-describedby': described } : {})
  }
}
