/**
 * Status transitions declared once (`ResourceOverride.workflow`): each one becomes a row and bulk
 * action on the route that writes the status.
 */
import type { ActionKind, CapabilitySpec, I18nKey } from './types/manifest.js'

export interface StatusTransition {
  /** The value the status takes. */
  to: string
  /** The values it may start from; without it, any value but `to`. */
  from?: string | string[]
  /** Default `action.<resource>.<transition>`. */
  label?: I18nKey
  icon?: string
  confirm?: boolean
  confirmText?: I18nKey
  /** Default `['row', 'bulk']`. */
  target?: ActionKind[]
}

export interface StatusWorkflow<F extends string = string> {
  /** The status field. */
  field: F
  /** The capability of the route that writes it, default the one named as the field: a volcanic
   *  backend names `PATCH /vehicles/:id/status` `status`. `update` where only the record's own
   *  update route writes it. */
  via?: string
  /** By name, in the order of the buttons. */
  transitions: Record<string, StatusTransition>
}

/**
 * The capabilities with the transitions in place of the action they go through. Whoever may not
 * call that route gets no transition: the manifest leaves it out for them.
 */
export function withTransitions(
  resource: string,
  capabilities: CapabilitySpec[],
  { field, via = field, transitions }: StatusWorkflow
): CapabilitySpec[] {
  const base = capabilities.find((c) => c.name === via && c.enabled !== false)
  if (!base) return capabilities
  const actions = Object.entries(transitions).map(([name, { to, from, ...look }]): CapabilitySpec => ({
    name,
    kind: 'action',
    method: base.method,
    path: base.path,
    roles: base.roles,
    label: `action.${resource}.${name}`,
    target: ['row', 'bulk'],
    refresh: true,
    ...look,
    payload: { [field]: to },
    visibleWhen: { [field]: from === undefined ? { neq: to } : { in: [from].flat() } }
  }))
  const kept = capabilities.filter((c) => !(c.name in transitions))
  const at = kept.indexOf(base)
  // A CRUD verb keeps its own place; the bare status action would only ask for the value by hand.
  if (at >= 0 && base.kind === 'action') return [...kept.slice(0, at), ...actions, ...kept.slice(at + 1)]
  return [...kept, ...actions]
}
