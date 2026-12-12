/**
 * The palette layer's invariants.
 *
 * `tokensFor` is the whole colour half of the skin, and it is a pure function —
 * so it can be checked without a browser, which is what makes these assertions
 * cheap enough to run on every commit. Each one corresponds to a way the
 * generated ladder has actually gone wrong or could:
 *
 *   an empty or truncated map     the skin then paints nothing of DSH
 *   a non-string or NaN value     `setProperty` accepts it and the token
 *                                 silently produces no colour
 *   a missing scheme primitive    `mix(undefined, …)` yields `#NaNNaNNaN`
 *   two schemes sharing an id     `theme.register` throws on the duplicate
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createContext, runInContext } from 'node:vm'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')

const context = createContext({})
runInContext(
  readFileSync(resolve(root, 'src/palettes.js'), 'utf8') +
    `
    globalThis.__p = {
      schemes: SCHEMES,
      defaultScheme: DEFAULT_SCHEME,
      uegPalettes: UEG_PALETTES,
      defaultUegPalette: DEFAULT_UEG_PALETTE,
      uegPaletteById,
      resolveScheme,
      themeId,
      schemeOfTheme,
      tokensFor,
      skinTokensFor,
      publicTokensFor,
      PUBLIC_TOKEN_NAMES,
      lightnessOverlay,
      lightnessRange,
      LIGHTNESS_MAX,
    }
  `,
  context,
)
const p = context.__p

/** The tokens a skin MUST reach: the surfaces and ink of the shell itself. */
const REQUIRED = [
  '--dsw-alias-bg-base',
  '--dsw-alias-bg-layer-1',
  '--dsw-alias-bg-layer-2',
  '--dsw-alias-bg-overlay',
  '--dsw-specific-sidebar-fill',
  '--dsw-alias-label-primary',
  '--dsw-alias-label-secondary',
  '--dsw-alias-label-tertiary',
  '--dsw-alias-border-l1',
  '--dsw-alias-border-l2',
  '--dsw-alias-brand-primary',
  '--dsw-alias-button-primary-fill',
  '--dsw-alias-state-error-primary',
  '--dsw-alias-state-success-primary',
  '--dsw-specific-bubble',
  '--dsw-specific-input-major',
  '--shiki-token-keyword',
  '--shiki-token-string',
]

/** The stable tokens another plugin is allowed to consume. */
const PUBLIC = [
  '--dsh-550c-accent', '--dsh-550c-accent-strong', '--dsh-550c-accent-dim',
  '--dsh-550c-bg', '--dsh-550c-panel', '--dsh-550c-border',
  '--dsh-550c-text', '--dsh-550c-text-secondary', '--dsh-550c-text-tertiary',
  '--dsh-550c-selection-bg', '--dsh-550c-selection-text',
  '--dsh-550c-code-bg', '--dsh-550c-code-text',
  '--dsh-550c-diff-add-bg', '--dsh-550c-diff-add-text',
  '--dsh-550c-diff-del-bg', '--dsh-550c-diff-del-text',
  '--dsh-550c-error', '--dsh-550c-error-bg', '--dsh-550c-scanline',
  '--dsh-550c-font-body', '--dsh-550c-font-code', '--dsh-550c-font-terminal',
  '--dsh-550c-font-hud',
]

/** Parse the hex/rgba forms emitted by the public palette. */
function parseColor(value) {
  const hex = /^#([0-9a-f]{6})$/i.exec(value)
  if (hex !== null) return hex[1].match(/../g).map((pair) => parseInt(pair, 16))
  const rgba = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(value)
  assert.ok(rgba !== null, `unsupported colour value: ${value}`)
  const alpha = Number(rgba[4])
  assert.ok(alpha >= 0 && alpha <= 1, `alpha out of range: ${value}`)
  return [Number(rgba[1]), Number(rgba[2]), Number(rgba[3])]
}

/** Composite an rgba foreground over an opaque ground. */
function composite(value, ground) {
  const color = parseColor(value)
  const alpha = /^rgba/.test(value) ? Number(value.match(/,([\d.]+)\)$/)[1]) : 1
  return color.map((channel, index) => Math.round(channel * alpha + ground[index] * (1 - alpha)))
}

test('the public contract is complete, stable and well-formed', () => {
  assert.deepEqual(Array.from(p.PUBLIC_TOKEN_NAMES), PUBLIC, 'the public token list is a contract and may not drift')
  for (const scheme of p.schemes) {
    const tokens = p.skinTokensFor(scheme)
    for (const name of PUBLIC) assert.ok(name in tokens, `${scheme.id}: public token missing ${name}`)
    assert.deepEqual(Object.keys(p.publicTokensFor(scheme, 'sans')), PUBLIC)
    for (const name of PUBLIC.filter((entry) => !entry.includes('font'))) {
      const value = tokens[name]
      assert.equal(typeof value, 'string')
      assert.ok(!/NaN|undefined/.test(value), `${scheme.id}: ${name} is ${value}`)
      parseColor(value)
    }
    // A CSS custom property with a misspelt colour is accepted by setProperty and
    // then resolves to nothing, which is the silent failure this guards.
    assert.match(tokens['--dsh-550c-font-code'], /monospace$/)
    assert.match(tokens['--dsh-550c-font-terminal'], /monospace$/)
    assert.match(tokens['--dsh-550c-font-hud'], /monospace$/)
  }
})

test('public foreground/background pairs keep WCAG AA contrast', () => {
  for (const scheme of p.schemes) {
    const tokens = p.skinTokensFor(scheme)
    const ground = parseColor(tokens['--dsh-550c-bg'])
    const pairs = [
      ['text', 'bg'], ['text-secondary', 'panel'], ['selection-text', 'selection-bg'],
      ['code-text', 'code-bg'], ['diff-add-text', 'diff-add-bg'],
      ['diff-del-text', 'diff-del-bg'], ['error', 'error-bg'],
    ]
    for (const [ink, surface] of pairs) {
      const fg = composite(tokens[`--dsh-550c-${ink}`], ground)
      const bg = composite(tokens[`--dsh-550c-${surface}`], ground)
      const toHex = (rgb) => '#' + rgb.map((value) => value.toString(16).padStart(2, '0')).join('')
      const ratio = contrast(toHex(fg), toHex(bg))
      assert.ok(ratio >= 4.5, `${scheme.id}: ${ink} on ${surface} only reaches ${ratio.toFixed(2)}:1`)
    }
  }
})

test('body font is a preference while code, terminal and HUD stay monospace', () => {
  for (const scheme of p.schemes) {
    const sans = p.skinTokensFor(scheme, 'sans')
    const mono = p.skinTokensFor(scheme, 'mono')
    assert.notEqual(sans['--dsh-550c-font-body'], mono['--dsh-550c-font-body'])
    assert.match(sans['--dsh-550c-font-body'], /sans-serif$/)
    assert.match(mono['--dsh-550c-font-body'], /monospace$/)
    for (const name of ['--dsh-550c-font-code', '--dsh-550c-font-terminal', '--dsh-550c-font-hud']) {
      assert.equal(sans[name], mono[name], `${scheme.id}: ${name} must not follow the body preference`)
    }
  }
})

test('closing the skin retracts every public token', () => {
  const client = readFileSync(resolve(root, 'src/client.js'), 'utf8')
  assert.match(client, /PUBLIC_TOKEN_NAMES\.concat\(Object\.keys\(skinTokensFor\(scheme\)\)\)/)
  assert.match(client, /root\.style\.removeProperty\(name\)/)
})

test('the supported schemes have unique ids and unique theme ids', () => {
  const ids = Array.from(p.schemes, (scheme) => scheme.id)
  assert.deepEqual(ids, ['white', 'amber', 'green', 'cyan', 'paper', 'ueg'])
  assert.equal(new Set(ids).size, ids.length, 'scheme ids must be unique')
  const themeIds = p.schemes.map((scheme) => p.themeId(scheme))
  assert.equal(new Set(themeIds).size, themeIds.length, 'registered theme ids must be unique')
  for (const id of themeIds) assert.match(id, /^550c-[a-z-]+$/)
})

test('the default scheme is white, and is the one the row offers first', () => {
  // "Default" is a real property with one definition, not a comment: the scheme
  // at the front of the list is the one the skin starts on, and this pins it so
  // the row's first option and the default cannot drift apart.
  assert.equal(p.defaultScheme, 'white', 'the default scheme must be white')
  assert.equal(p.schemes[0].id, p.defaultScheme, 'the default must be the first scheme offered')

  // And the host half must accept it in the same order, or a stored default would
  // be rejected on load and the skin would come back on a different colour than
  // it left.
  const host = readFileSync(resolve(root, 'lib/index.js'), 'utf8')
  const list = host.match(/const SCHEMES = \[([^\]]*)\]/)
  assert.ok(list !== null, 'the host must declare its accepted schemes')
  const accepted = list[1]
    .split(',')
    .map((entry) => entry.trim().replace(/^'|'$/g, ''))
    .filter(Boolean)
  for (const scheme of p.schemes) {
    assert.ok(accepted.includes(scheme.id), `the host must accept the scheme "${scheme.id}"`)
  }
  assert.equal(accepted[0], 'off', 'the host list starts with the off switch')
  assert.equal(accepted[1], p.defaultScheme, 'the host must list the default first, after "off"')
})

test('every scheme resolves to a complete, well-formed ladder', () => {
  for (const scheme of p.schemes) {
    const ladder = p.tokensFor(scheme)
    const entries = Object.entries(ladder)
    assert.ok(entries.length >= 120, `${scheme.id}: expected a full ladder, got ${entries.length}`)

    for (const [name, value] of entries) {
      assert.match(name, /^--[a-z0-9-]+$/, `${scheme.id}: bad token name ${name}`)
      assert.equal(typeof value, 'string', `${scheme.id}: ${name} is not a string`)
      assert.notEqual(value, '', `${scheme.id}: ${name} is empty`)
      assert.ok(!value.includes('NaN'), `${scheme.id}: ${name} resolved to ${value}`)
      assert.ok(!value.includes('undefined'), `${scheme.id}: ${name} resolved to ${value}`)
    }
  }
})

test('every scheme reaches the shell surfaces and ink', () => {
  for (const scheme of p.schemes) {
    const ladder = p.tokensFor(scheme)
    for (const name of REQUIRED) {
      assert.ok(name in ladder, `${scheme.id}: ladder is missing ${name}`)
    }
  }
})

test('the schemes are actually different palettes', () => {
  const seen = new Map()
  for (const scheme of p.schemes) {
    const ladder = p.tokensFor(scheme)
    const key = ladder['--dsw-alias-bg-base'] + '/' + ladder['--dsw-alias-brand-primary']
    assert.ok(!seen.has(key), `${scheme.id} shares its base and accent with ${seen.get(key)}`)
    seen.set(key, scheme.id)
  }
})

/** Relative luminance of an sRGB hex colour. */
const luminance = (hex) => {
  const parts = hex.replace('#', '').match(/../g).map((pair) => parseInt(pair, 16) / 255)
  const [r, g, b] = parts.map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

test('ink is legible against the surface it sits on', () => {
  for (const scheme of p.schemes) {
    const ladder = p.tokensFor(scheme)
    const base = ladder['--dsw-alias-bg-base']
    const layer = ladder['--dsw-alias-bg-layer-1']
    // Body text must clear WCAG AA for normal text on both surfaces. Captions and
    // the faint rules are deliberately below this and are not asserted: the
    // author's own `--text-faint` is a decorative colour in the splash, and the
    // skin only uses it for 1px rules.
    assert.ok(contrast(ladder['--dsw-alias-label-primary'], base) >= 4.5, `${scheme.id}: primary ink on base`)
    assert.ok(contrast(ladder['--dsw-alias-label-primary'], layer) >= 4.5, `${scheme.id}: primary ink on layer-1`)
    assert.ok(contrast(ladder['--dsw-alias-label-secondary'], base) >= 4.5, `${scheme.id}: secondary ink on base`)
    assert.ok(contrast(ladder['--dsw-alias-label-tertiary'], base) >= 4.5, `${scheme.id}: tertiary ink on base`)
  }
})

test('coding syntax and diff channels stay distinct in every scheme', () => {
  for (const scheme of p.schemes) {
    const ladder = p.tokensFor(scheme)
    const pub = p.publicTokensFor(scheme, 'sans')
    const coreSyntax = [
      ladder['--shiki-token-comment'],
      ladder['--shiki-token-keyword'],
      ladder['--shiki-token-function'],
      ladder['--shiki-token-constant'],
      ladder['--shiki-token-string'],
      ladder['--shiki-token-parameter'],
    ].map((value) => value.toLowerCase())
    assert.equal(
      new Set(coreSyntax).size,
      coreSyntax.length,
      `${scheme.id}: core Shiki syntax tokens must all be distinct (${coreSyntax.join(', ')})`,
    )
    assert.notEqual(
      pub['--dsh-550c-diff-add-text'].toLowerCase(),
      pub['--dsh-550c-diff-del-text'].toLowerCase(),
      `${scheme.id}: diff add and del ink must differ`,
    )
    assert.notEqual(
      pub['--dsh-550c-diff-add-text'].toLowerCase(),
      pub['--dsh-550c-code-text'].toLowerCase(),
      `${scheme.id}: diff add ink must separate from plain code ink`,
    )
  }
})

test('plain and highlighted code keep at least 4.5:1 contrast on all schemes', () => {
  for (const scheme of p.schemes) {
    const ladder = p.tokensFor(scheme)
    const ground = ladder['--shiki-background']
    for (const [name, color] of Object.entries(ladder)) {
      if (name !== '--shiki-foreground' && !name.startsWith('--shiki-token-')) continue
      const ratio = contrast(ground, color)
      assert.ok(ratio >= 4.5, `${scheme.id}: ${name} only reaches ${ratio.toFixed(2)}:1`)
    }
  }
})

test('the skin tokens cover the CRT and the type stack', () => {
  for (const scheme of p.schemes) {
    const tokens = p.skinTokensFor(scheme)
    for (const name of ['--c-amber', '--c-bg', '--c-text', '--c-glow-rgb', '--c-mono', '--c-rule']) {
      assert.ok(name in tokens, `${scheme.id}: skin tokens missing ${name}`)
    }
    assert.match(tokens['--c-glow-rgb'], /^\d+,\d+,\d+$/, `${scheme.id}: glow must be a raw r,g,b triple`)

    // The signal-tear triple. Every scheme must declare one, because the channel
    // glitch draws with it — and it must come from the scheme rather than from
    // the stylesheet, or a phosphor that has one emission line ends up with a
    // coloured fringe borrowed from a screen that has three.
    for (const name of ['--c-glitch-1', '--c-glitch-2', '--c-glitch-3']) {
      assert.match(tokens[name], /^#[0-9a-f]{6}$/i, `${scheme.id}: ${name} must be a hex colour, got ${tokens[name]}`)
    }

    // P4 is MONOCHROME: its tear may not carry a hue. This is the assertion that
    // would have caught the red fringe on the white screen.
    if (scheme.id === 'white') {
      for (const name of ['--c-glitch-1', '--c-glitch-2', '--c-glitch-3']) {
        const [r, g, b] = tokens[name].replace('#', '').match(/../g).map((pair) => parseInt(pair, 16))
        assert.ok(
          Math.max(r, g, b) - Math.min(r, g, b) <= 8,
          `${scheme.id}: ${name} is ${tokens[name]}, but the white scheme is monochrome — its tear must be neutral`,
        )
      }
    }
  }
})

test('the elevated surfaces and the activity label are owned by the skin', () => {
  // These four are not colour preferences, they are the difference between the
  // skin being finished and the app's own light-theme defaults showing through.
  // Every one of them was missing until a live page was read back:
  //
  //   `--dsw-menu-surface-fill`            menus paint THIS, not `--dsw-specific-menu`
  //   `--dsw-alias-menu-group-header-fill` the sticky heading inside a menu
  //   `--dsw-alias-label-deep-diving`      the colour of `深度求索中`
  //   `--dsw-linear-gradient-think`        the 思考 block's fade
  //
  // A menu that falls back to DSH's value gets `#f8f9fa94` — a near-white 58%
  // wash — because the fill is translucent and its light half is what resolves
  // when the dark marker is absent. Pinned here so it cannot go missing again.
  const REQUIRED = [
    '--dsw-menu-surface-fill',
    '--dsw-alias-menu-group-header-fill',
    '--dsw-alias-label-deep-diving',
    '--dsw-alias-label-deep-diving-shimmer',
    '--dsw-linear-gradient-think',
    '--dsw-linear-think-select',
  ]
  for (const scheme of p.schemes) {
    const ladder = p.tokensFor(scheme)
    for (const name of REQUIRED) {
      assert.ok(name in ladder, `${scheme.id}: ladder is missing ${name}`)
      assert.ok(typeof ladder[name] === 'string' && ladder[name] !== '', `${scheme.id}: ${name} is empty`)
      assert.ok(!/NaN|undefined/.test(ladder[name]), `${scheme.id}: ${name} is malformed: ${ladder[name]}`)
    }
    // The menu material has to be effectively opaque, or the backdrop filter it
    // sits under shows the page through it and the panel goes milky again.
    const fill = ladder['--dsw-menu-surface-fill'].match(/^rgba\(\d+,\d+,\d+,([\d.]+)\)$/)
    assert.ok(fill !== null, `${scheme.id}: menu fill must be an rgba() tint, got ${ladder['--dsw-menu-surface-fill']}`)
    assert.ok(Number(fill[1]) >= 0.9, `${scheme.id}: menu fill is only ${fill[1]} opaque; the panel will read as glass`)

    // The activity label is the accent and its sweep is the bright accent, which
    // is what makes the running line read as this machine rather than as DSH's blue.
    assert.equal(ladder['--dsw-alias-label-deep-diving'], scheme.accent, `${scheme.id}: activity label must be the accent`)
    assert.equal(
      ladder['--dsw-alias-label-deep-diving-shimmer'],
      scheme.accentBright,
      `${scheme.id}: activity sweep must be the bright accent`,
    )
  }
})

test('the two halves agree on every preference field', () => {
  // The client half reads its fields from PREFS_SCHEMA; the host half has its own
  // list in lib/index.js, because it is a separate bundle. A field present on one
  // side and missing on the other is SILENT: on Desktop the host is the source of
  // truth, so its copy wins and the client is handed `undefined` for the field it
  // knows about. That is how `panel` arrived at the stylesheet as the literal
  // string "undefined" on its first live run.
  const client = readFileSync(resolve(root, 'src/client.js'), 'utf8')
  const host = readFileSync(resolve(root, 'lib/index.js'), 'utf8')

  const schema = client.match(/const PREFS_SCHEMA = \{([\s\S]*?)\n\}/)
  assert.ok(schema !== null, 'the client must declare a PREFS_SCHEMA')
  const clientFields = [...schema[1].matchAll(/^\s{2}(\w+):/gm)].map((match) => match[1])
  assert.ok(clientFields.length >= 6, `expected the client schema to list its fields, saw ${clientFields.length}`)

  // The host declares each field as `state.<name> = pick(input.<name>, ...)`.
  const hostFields = [...host.matchAll(/state\.(\w+) = [^\n]*input\.\1/g)].map((match) => match[1])

  const missingOnHost = clientFields.filter((name) => !hostFields.includes(name))
  const missingOnClient = hostFields.filter((name) => !clientFields.includes(name))
  assert.deepEqual(missingOnHost, [], 'these preferences never survive the host:\n  ' + missingOnHost.join('\n  '))
  assert.deepEqual(missingOnClient, [], 'the host stores fields the client does not know:\n  ' + missingOnClient.join('\n  '))
})

test('schemeOfTheme maps only this plugin ids', () => {
  assert.equal(p.schemeOfTheme('550c-amber').id, 'amber')
  assert.equal(p.schemeOfTheme('dark'), null)
  assert.equal(p.schemeOfTheme('catppuccin-mocha'), null)
  assert.equal(p.schemeOfTheme(undefined), null)
})

/* ── 亮度档位 ─────────────────────────────────────────────────────────────
   三个不变量：0 档必须零行为变化、抬升必须是**加性**的（色相不动）、
   抬完之后 token 表必须仍然完整（不能出现 NaN/undefined）。
   issue #1 提的就是这三个。 */

/** 深色配色允许的档位（正半边）。 */
const DARK_LEVELS = ['0', '10', '20', '30', '40', '50', '60']

const hexChannels = (hex) => {
  const body = hex.replace('#', '')
  return [0, 2, 4].map((i) => parseInt(body.slice(i, i + 2), 16))
}




/* 亮色主题：tone 必须显式声明，且不吃亮度档位（纸白再抬就糊了）。 */
test('only paper is a light scheme', () => {
  const light = p.schemes.filter((scheme) => scheme.tone === 'light')
  assert.equal(light.map((scheme) => scheme.id).join(','), 'paper')
  for (const scheme of p.schemes) {
    if (scheme.id !== 'paper') assert.equal(scheme.tone ?? 'dark', 'dark', scheme.id + ' must declare tone dark')
  }
})

/* ── 亮度：全局曝光层 ─────────────────────────────────────────────────────
   滑块不再改 token，而是给出一个盖住整屏的滤镜层参数：
   screen + 白 = 加法提亮（黑也抬得起来），multiply + 黑 = 压暗。 */

test('lightness 0 is a no-op layer', () => {
  for (const tone of ['dark', 'light']) {
    assert.equal(p.lightnessOverlay('0', tone).alpha, 0, tone + ' @0 must be transparent')
  }
})

test('dark themes brighten with screen, light themes darken with multiply', () => {
  const up = p.lightnessOverlay('40', 'dark')
  assert.equal(up.blend, 'screen')
  assert.equal(up.color, '#ffffff')
  assert.equal(up.alpha, Math.round((40 / 255) * 1000) / 1000)

  const down = p.lightnessOverlay('-40', 'light')
  assert.equal(down.blend, 'multiply')
  assert.equal(down.color, '#000000')
  assert.equal(down.alpha, Math.round((40 / 255) * 1000) / 1000)
})

test('a light theme never brightens, even if a positive value sneaks in', () => {
  const overlay = p.lightnessOverlay('40', 'light')
  assert.equal(overlay.blend, 'multiply', 'positive lightness on paper must not wash it out')
  assert.equal(overlay.alpha, 0, 'paper clamps the positive half to 0')
})

/* ── UEG 独立多套配色（obsidian / orbital / moss / bunker / arctic） ───────── */

test('UEG sub-palettes are unique, host-synced, and obsidian is default', () => {
  const ids = Array.from(p.uegPalettes, (pal) => pal.id)
  assert.deepEqual(ids, ['obsidian', 'orbital', 'moss', 'bunker', 'arctic'])
  assert.equal(p.defaultUegPalette, 'obsidian')
  assert.equal(ids[0], p.defaultUegPalette)
  assert.equal(p.uegPaletteById('unknown').id, p.defaultUegPalette)

  const host = readFileSync(resolve(root, 'lib/index.js'), 'utf8')
  const list = host.match(/const UEG_PALETTES = \[([^\]]*)\]/)
  assert.ok(list !== null, 'the host must declare its accepted UEG_PALETTES')
  const accepted = list[1]
    .split(',')
    .map((entry) => entry.trim().replace(/^'|'$/g, ''))
    .filter(Boolean)
  assert.deepEqual(accepted, ids, 'host UEG_PALETTES must match client UEG_PALETTES')
})

test('every UEG sub-palette builds a complete ladder, distinct identity, UEG hardware tokens, and WCAG AA contrast', () => {
  const uegBase = p.schemes.find((s) => s.id === 'ueg')
  assert.ok(uegBase !== undefined)
  const seen = new Map()
  const UEG_HW_TOKENS = [
    '--u-bg', '--u-bg-rgb', '--u-sidebar', '--u-sidebar-rgb', '--u-panel', '--u-win',
    '--u-ink', '--u-ink-rgb', '--u-accent', '--u-accent-bright', '--u-accent-rgb',
    '--u-dim', '--u-faint', '--u-hi', '--u-hi-rgb',
  ]

  for (const pal of p.uegPalettes) {
    const resolved = p.resolveScheme(uegBase, pal.id)
    assert.equal(resolved.id, 'ueg', 'resolveScheme must keep top-level scheme id as ueg')
    assert.equal(resolved.uegPalette, pal.id)
    assert.equal(resolved.tone, pal.id === 'arctic' ? 'light' : 'dark')

    const ladder = p.tokensFor(resolved)
    const entries = Object.entries(ladder)
    assert.ok(entries.length >= 120, `ueg/${pal.id}: expected full ladder, got ${entries.length}`)
    for (const [name, value] of entries) {
      assert.ok(typeof value === 'string' && value !== '' && !/NaN|undefined/.test(value), `ueg/${pal.id}: bad ${name}=${value}`)
    }
    for (const name of REQUIRED) {
      assert.ok(name in ladder, `ueg/${pal.id}: missing ${name}`)
    }

    const pairKey = ladder['--dsw-alias-bg-base'] + '/' + ladder['--dsw-alias-brand-primary']
    assert.ok(!seen.has(pairKey), `ueg/${pal.id} duplicates base/accent of ${seen.get(pairKey)}`)
    seen.set(pairKey, pal.id)

    // Semantic UEG hardware tokens & public tokens
    const skinTokens = p.skinTokensFor(resolved, 'sans')
    for (const name of UEG_HW_TOKENS) {
      assert.ok(name in skinTokens, `ueg/${pal.id}: missing hardware token ${name}`)
      assert.ok(!/NaN|undefined/.test(skinTokens[name]), `ueg/${pal.id}: bad ${name}=${skinTokens[name]}`)
    }
    for (const rgbName of ['--u-bg-rgb', '--u-sidebar-rgb', '--u-ink-rgb', '--u-accent-rgb', '--u-hi-rgb']) {
      assert.match(skinTokens[rgbName], /^\d+,\d+,\d+$/, `ueg/${pal.id}: ${rgbName} must be r,g,b`)
    }

    // Shell ink WCAG AA contrast
    const base = ladder['--dsw-alias-bg-base']
    const layer = ladder['--dsw-alias-bg-layer-1']
    assert.ok(contrast(ladder['--dsw-alias-label-primary'], base) >= 4.5, `ueg/${pal.id}: primary ink on base`)
    assert.ok(contrast(ladder['--dsw-alias-label-primary'], layer) >= 4.5, `ueg/${pal.id}: primary ink on layer-1`)
    assert.ok(contrast(ladder['--dsw-alias-label-secondary'], base) >= 4.5, `ueg/${pal.id}: secondary ink on base`)
    assert.ok(contrast(ladder['--dsw-alias-label-tertiary'], base) >= 4.5, `ueg/${pal.id}: tertiary ink on base`)

    // Public contract pairs WCAG AA contrast
    const ground = parseColor(skinTokens['--dsh-550c-bg'])
    const pairs = [
      ['text', 'bg'], ['text-secondary', 'panel'], ['selection-text', 'selection-bg'],
      ['code-text', 'code-bg'], ['diff-add-text', 'diff-add-bg'],
      ['diff-del-text', 'diff-del-bg'], ['error', 'error-bg'],
    ]
    for (const [ink, surface] of pairs) {
      const fg = composite(skinTokens[`--dsh-550c-${ink}`], ground)
      const bg = composite(skinTokens[`--dsh-550c-${surface}`], ground)
      const toHex = (rgb) => '#' + rgb.map((value) => value.toString(16).padStart(2, '0')).join('')
      const ratio = contrast(toHex(fg), toHex(bg))
      assert.ok(ratio >= 4.5, `ueg/${pal.id}: ${ink} on ${surface} only reaches ${ratio.toFixed(2)}:1`)
    }

    // Shiki syntax distinctness + WCAG AA contrast
    const coreSyntax = [
      ladder['--shiki-token-comment'],
      ladder['--shiki-token-keyword'],
      ladder['--shiki-token-function'],
      ladder['--shiki-token-constant'],
      ladder['--shiki-token-string'],
      ladder['--shiki-token-parameter'],
    ].map((value) => value.toLowerCase())
    assert.equal(new Set(coreSyntax).size, coreSyntax.length, `ueg/${pal.id}: core Shiki syntax tokens must be distinct`)
    const shikiGround = ladder['--shiki-background']
    for (const [name, color] of entries) {
      if (name !== '--shiki-foreground' && !name.startsWith('--shiki-token-')) continue
      const ratio = contrast(shikiGround, color)
      assert.ok(ratio >= 4.5, `ueg/${pal.id}: ${name} only reaches ${ratio.toFixed(2)}:1`)
    }
  }
})
