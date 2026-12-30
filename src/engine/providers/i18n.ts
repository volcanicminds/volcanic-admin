/**
 * Refine's own notifications ("Successfully created brand") in the language of the console.
 *
 * Refine names the record by asking for the key `<identifier>.<identifier>`: that is the singular
 * label of the resource. A text Refine asks for and no dictionary holds stays Refine's default.
 */
import { useMemo } from 'react'
import type { I18nProvider } from '@refinedev/core'
import { useI18n } from '../i18n.js'
import type { AdminModel } from '../types/model.js'

type Vars = Record<string, string | number>

export function refineI18n(
  i18n: Pick<ReturnType<typeof useI18n>, 't' | 'has' | 'locale' | 'setLocale'>,
  model?: AdminModel
): I18nProvider {
  const { t, has, locale, setLocale } = i18n
  return {
    // Refine calls it as (key, options, default) and as (key, default).
    translate: (key: string, options?: unknown, defaultMessage?: string) => {
      const vars = typeof options === 'object' && options !== null ? (options as Vars) : undefined
      const fallback = typeof options === 'string' ? options : defaultMessage
      const named = model?.resources.find(({ spec }) => key === `${spec.name}.${spec.name}`)
      if (named) return t(named.spec.label.singular)
      return has(key) ? t(key, vars) : (fallback ?? t(key, vars))
    },
    getLocale: () => locale,
    changeLocale: async (next: string) => setLocale(next)
  }
}

export function useRefineI18n(model?: AdminModel): I18nProvider {
  const i18n = useI18n()
  return useMemo(() => refineI18n(i18n, model), [i18n, model])
}
