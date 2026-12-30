import { describe, expect, it } from 'vitest'
import { compactName, fullName, type Identity } from '@/ui/layout/identityName'

describe('the name of the person signed in', () => {
  it.each<[string, Identity | undefined, string, string]>([
    ['both names', { firstName: 'Mario', lastName: 'Rossi', email: 'm@x.it' }, 'Mario Rossi', 'Mario R.'],
    ['a lower-case last name', { firstName: 'Ada', lastName: 'de Marchi' }, 'Ada de Marchi', 'Ada D.'],
    ['spaces around them', { firstName: ' Mario ', lastName: ' Rossi ' }, 'Mario Rossi', 'Mario R.'],
    ['a letter of two code units', { firstName: 'Mario', lastName: '𐐨x' }, 'Mario 𐐨x', 'Mario 𐐀.'],
    ['the first name alone', { firstName: 'Mario', lastName: ' ' }, 'Mario', 'Mario'],
    ['the last name alone', { lastName: 'Rossi' }, 'Rossi', 'Rossi'],
    ['the username before the email', { username: 'mario', email: 'm@x.it' }, 'mario', 'mario'],
    ['the email alone', { email: 'm@x.it' }, 'm@x.it', 'm@x.it'],
    ['nothing', {}, '', ''],
    ['no identity yet', undefined, '', '']
  ])('%s', (_, identity, full, compact) => {
    expect(fullName(identity)).toBe(full)
    expect(compactName(identity)).toBe(compact)
  })
})
