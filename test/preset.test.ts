import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import preset from '../tailwind-preset.js'

type Base = Record<string, Record<string, unknown>>

/** What the preset's own plugins add to the base layer, with a stub for Tailwind's plugin API. */
function baseRules(): Base {
  const rules: Base = {}
  const api = {
    addBase: (r: Base) => Object.assign(rules, r),
    theme: (path: string) => (path === 'screens.md' ? '768px' : undefined)
  }
  // Only the preset's local plugin is a bare function; the packaged ones are { handler } objects.
  for (const plugin of preset.plugins ?? []) if (typeof plugin === 'function') plugin(api as never)
  return rules
}

type Rgb = [number, number, number]

/** The sRGB channels, 0 to 1, of an `h s% l%` triplet as `hsl(var(--token))` paints it. */
function rgb(triplet: string): Rgb {
  const [h, s, l] = triplet.split(' ').map((v) => parseFloat(v) / (v.endsWith('%') ? 100 : 1))
  const k = (n: number) => (n + h / 30) % 12
  const channel = (n: number) => l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
  return [channel(0), channel(8), channel(4)]
}

/** A color at `alpha` over another, as `bg-destructive/10` paints on a card. */
function over(top: Rgb, bottom: Rgb, alpha: number): Rgb {
  return top.map((c, i) => c * alpha + bottom[i] * (1 - alpha)) as Rgb
}

/** WCAG 2.2 contrast ratio of two colors. */
function contrast(a: Rgb, b: Rgb): number {
  const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  const luminance = ([r, g, b]: Rgb) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}

describe('tailwind preset', () => {
  it('emits the theme tokens of both themes, so any sheet applying it carries them', () => {
    const rules = baseRules()
    expect(rules[':root']['--primary']).toBe('22 92% 36%')
    expect(rules['.dark']['--primary']).toBe('24 95% 53%')
    expect(rules[':root']['--page-padding']).toBe('1rem')
    expect(rules['@media (min-width: 768px)']).toEqual({ ':root': { '--page-padding': '1.5rem' } })
  })

  it('gives each theme a destructive red readable as text and under its own foreground (WCAG 1.4.3)', () => {
    const rules = baseRules()
    for (const theme of [':root', '.dark']) {
      const token = (name: string) => rgb((rules[theme] as Record<string, string>)[name])
      const red = token('--destructive')
      const checks: Record<string, number> = {
        'text on --background': contrast(red, token('--background')),
        'text on --card': contrast(red, token('--card')),
        'text on --muted': contrast(red, token('--muted')),
        'text on its /10 tint over --card': contrast(red, over(red, token('--card'), 0.1)),
        'foreground on it': contrast(token('--destructive-foreground'), red),
        "foreground on hover's /90 over --background": contrast(token('--destructive-foreground'), over(red, token('--background'), 0.9))
      }
      for (const [check, ratio] of Object.entries(checks)) expect(ratio, `${theme} ${check}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('is the only place the tokens are written: the admin sheet declares none of its own', () => {
    const css = readFileSync(new URL('../src/globals.css', import.meta.url), 'utf8')
    expect(css).not.toMatch(/--[a-z-]+\s*:/)
  })
})
