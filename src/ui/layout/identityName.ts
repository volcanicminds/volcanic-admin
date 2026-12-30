/** How the console names the person signed in: in full where there is room, short in the topbar. */
export interface Identity {
  firstName?: string
  lastName?: string
  email?: string
  username?: string
}

const words = (...parts: Array<string | undefined>) =>
  parts
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ')

const account = (identity: Identity | undefined) => identity?.username || identity?.email || ''

/** `Mario Rossi`, else the username, else the email. Empty when nothing names the person. */
export function fullName(identity: Identity | undefined): string {
  return words(identity?.firstName, identity?.lastName) || account(identity)
}

/** `Mario R.`: the last name is abbreviated only beside a first name, alone it stays whole. */
export function compactName(identity: Identity | undefined): string {
  const first = identity?.firstName?.trim()
  // By code point, so a letter outside the basic plane is not cut in half.
  const [initial] = identity?.lastName?.trim() ?? ''
  return first && initial ? `${first} ${initial.toLocaleUpperCase()}.` : fullName(identity)
}
