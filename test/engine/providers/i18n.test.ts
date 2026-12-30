import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { I18nProvider as RefineI18n } from '@refinedev/core'
import { describe, expect, it } from 'vitest'
import { defaultDictionaries, I18nProvider, useI18n } from '@/engine/i18n'
import { interpretManifest } from '@/engine/interpreter'
import { refineI18n } from '@/engine/providers/i18n'
import { manifest, resource } from '../../helpers/manifest'

// What Refine asks for, with the arguments it uses (`@refinedev/core`, the mutation hooks).
describe("Refine's own texts", () => {
  const dictionaries = { it: { ...defaultDictionaries.it, 'res.car.singular': 'Auto' }, en: defaultDictionaries.en }
  const model = interpretManifest(
    manifest({ resources: [resource({ name: 'car', label: { singular: 'res.car.singular', plural: 'res.car.plural' } })] })
  )
  let provider!: RefineI18n
  function Probe() {
    provider = refineI18n(useI18n(), model)
    return null
  }
  renderToStaticMarkup(
    createElement(I18nProvider, { dictionaries, defaultLocale: 'it', locales: ['it', 'en'], children: createElement(Probe) })
  )
  const { translate } = provider

  it('names the record with the label of its resource', () => {
    expect(translate('car.car', 'car')).toBe('Auto')
    expect(translate('notifications.createSuccess', { resource: translate('car.car', 'car') }, 'Successfully created car')).toBe(
      'Creazione riuscita: Auto'
    )
  })

  it('has words of its own for every notification, in both languages', () => {
    const keys = ['success', 'createSuccess', 'editSuccess', 'deleteSuccess', 'createError', 'editError', 'deleteError', 'error']
    for (const locale of ['en', 'it']) {
      expect(keys.filter((key) => !(`notifications.${key}` in defaultDictionaries[locale]))).toEqual([])
    }
    expect(translate('notifications.success', 'Success')).toBe('')
  })

  it("keeps Refine's text where no dictionary has one", () => {
    expect(translate('buttons.unknown', 'Default')).toBe('Default')
    expect(translate('buttons.unknown', { a: 1 }, 'Default')).toBe('Default')
  })

  it('answers with the language of the console', () => {
    expect(provider.getLocale()).toBe('it')
  })
})
