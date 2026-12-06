/**
 * Cross-plugin contract checks.
 *
 * Covers both structural invariants and live runtime behavior in a sandboxed DOM:
 *   - foreign `html[data-dsh-skin]` full retraction & clean restoration round-trip
 *   - `body[data-we-wallpaper]` decoration suspension without losing palette tokens
 *   - clean `body[data-ds-dark-theme]` handover on yield and teardown
 *   - body typography decoupled from code, terminal and HUD
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const client = readFileSync(resolve(root, 'src/client.js'), 'utf8')
const css = readFileSync(resolve(root, 'src/skin.css'), 'utf8')
const palettes = readFileSync(resolve(root, 'src/palettes.js'), 'utf8')
const crt = readFileSync(resolve(root, 'src/crt.js'), 'utf8')
const pageContract = readFileSync(resolve(root, 'src/page-contract.js'), 'utf8')

const stripComments = (source) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1')

test('external ownership is continuously observed, not read once', () => {
  const code = stripComments(client)
  assert.match(code, /const HOST_SKIN_ATTR = 'data-dsh-skin'/)
  assert.match(code, /const WALLPAPER_ATTR = 'data-we-wallpaper'/)
  // Must wrap syncExternal in an arrow so MutationObserver's records array is never passed as `force`.
  assert.match(code, /new MutationObserver\(\(\) => syncExternal\(\)\)/)
  assert.match(code, /attributeFilter: \[HOST_SKIN_ATTR, WALLPAPER_ATTR\]/)
  assert.match(code, /subtree: true/)
  assert.match(code, /hostSkin !== '550c' && hostSkin !== 'dsh-550c'/)
})

test('a foreign skin retracts palette, ladder, stylesheet and decorations', () => {
  const block = client.match(/if \(state === 'host'\) \{([\s\S]*?)\n  \}/)
  assert.ok(block !== null, 'the host-yield branch must exist')
  for (const action of [
    'retractPublicTokens()',
    'retractSkinTokens(',
    'removeLadder()',
    'removeSkinStyle()',
    'clearEffectAttributes()',
    'releaseDarkMode()',
    'suspendFurniture()',
    'removeAttribute(ATTR.skin)',
  ]) assert.ok(block[1].includes(action), `host yield must call ${action}`)
})

test('a wallpaper suspends every full-screen layer in CSS', () => {
  const rule = css.match(/html\[data-550c\]\[data-550c-external='wallpaper'\][^{]*\{([\s\S]*?)\}/)
  assert.ok(rule !== null, 'the wallpaper arbitration rule must exist')
  for (const layer of ['.c-crt', '.c-grid', '.c-eye', '.c-lift']) {
    assert.ok(rule[0].includes(layer), `wallpaper must suspend ${layer}`)
  }
  assert.match(rule[1], /display:\s*none/)
})

test('body typography is decoupled from code, terminal and HUD', () => {
  assert.match(client, /bodyFont: 'data-550c-body-font'/)
  assert.match(client, /bodyFont: \{ allowed: BODY_FONTS/)
  assert.match(client, /raw\?\.bodyFont === undefined[\s\S]*raw\.mono === 'on' \? 'mono' : 'sans'/)
  assert.match(css, /--dsw-font-family: var\(--dsh-550c-font-body\)/)
  assert.match(css, /:where\(pre, code, kbd, samp, \[class\*='_shiki'\]/)
  assert.match(css, /font-family: var\(--dsh-550c-font-code\)/)
  assert.match(css, /font-family: var\(--dsh-550c-font-terminal\)/)
  assert.match(css, /font-family: var\(--dsh-550c-font-hud\)/)
  const selectors = css.replace(/\/\*[\s\S]*?\*\//g, '')
  assert.equal(selectors.includes("html[data-550c]:not([data-550c-mono='off'])"), false, 'legacy mono must not drive typography')
})

test('full-screen layers stay below the boot splash', () => {
  const splash = 2147482000
  for (const selector of ['.c-crt', '.c-eye', '.c-lift']) {
    const blocks = [...css.matchAll(new RegExp(selector + '\\s*\\{([\\s\\S]*?)\\}', 'g'))]
    assert.ok(blocks.length > 0, `${selector} must have a positioning rule`)
    for (const block of blocks) {
      const match = block[1].match(/z-index:\s*(\d+)/)
      if (match === null) continue
      assert.ok(Number(match[1]) < splash, `${selector} is above the boot splash`)
    }
  }
})

test('selection, code, diff and error use the public contract', () => {
  for (const token of [
    '--dsh-550c-selection-bg', '--dsh-550c-selection-text', '--dsh-550c-code-bg',
    '--dsh-550c-code-text', '--dsh-550c-diff-add-bg', '--dsh-550c-diff-add-text',
    '--dsh-550c-diff-del-bg', '--dsh-550c-diff-del-text', '--dsh-550c-error',
    '--dsh-550c-error-bg', '--dsh-550c-scanline',
  ]) assert.ok(css.includes(`var(${token})`), `${token} is not consumed by the stylesheet`)
  assert.match(css, /\[data-diff='add'\]/)
  assert.match(css, /\[data-diff='del'\]/)
  assert.match(css, /\[role='alert'\]/)
})

/* ── Behavioral VM round-trip tests for external handshake & dark-mode handback ── */

function createSkinSandbox(initialPrefs) {
  const observers = []
  const notify = (target, kind, attr) => {
    for (const obs of [...observers]) {
      if (!obs.active) continue
      const matchTarget = obs.target === target || (obs.opts.subtree && isDescendant(obs.target, target))
      if (!matchTarget) continue
      if (kind === 'attr') {
        if (!obs.opts.attributes) continue
        if (obs.opts.attributeFilter && !obs.opts.attributeFilter.includes(attr)) continue
      } else if (kind === 'child') {
        if (!obs.opts.childList) continue
      }
      obs.cb([{ type: kind === 'attr' ? 'attributes' : 'childList', target, attributeName: attr }], obs)
    }
  }
  const isDescendant = (parent, node) => {
    let cur = node
    while (cur !== null) {
      if (cur === parent) return true
      cur = cur.parentElement
    }
    return false
  }

  class FakeStyle {
    constructor(owner) {
      this._owner = owner
      this._props = new Map()
      this._colorScheme = ''
      this.background = ''
      this.mixBlendMode = ''
      this.opacity = ''
      this.display = ''
    }
    get colorScheme() { return this._colorScheme }
    set colorScheme(v) {
      this._colorScheme = String(v)
      notify(this._owner, 'attr', 'style')
    }
    setProperty(k, v) { this._props.set(k, String(v)) }
    removeProperty(k) { this._props.delete(k) }
    getPropertyValue(k) { return this._props.get(k) ?? '' }
    keys() { return [...this._props.keys()] }
  }

  class FakeElement {
    constructor(tag) {
      this.tagName = tag.toUpperCase()
      this.id = ''
      this.className = ''
      this.textContent = ''
      this.parentElement = null
      this.children = []
      this.dataset = {}
      this._attrs = new Map()
      this.style = new FakeStyle(this)
    }
    get isConnected() { return isDescendant(documentElement, this) }
    setAttribute(name, value) {
      this._attrs.set(name, String(value))
      notify(this, 'attr', name)
    }
    getAttribute(name) {
      return this._attrs.has(name) ? this._attrs.get(name) : null
    }
    hasAttribute(name) { return this._attrs.has(name) }
    removeAttribute(name) {
      if (!this._attrs.has(name)) return
      this._attrs.delete(name)
      notify(this, 'attr', name)
    }
    appendChild(child) {
      if (child.parentElement) child.remove()
      child.parentElement = this
      this.children.push(child)
      notify(this, 'child', null)
      return child
    }
    remove() {
      if (!this.parentElement) return
      const parent = this.parentElement
      const idx = parent.children.indexOf(this)
      if (idx >= 0) parent.children.splice(idx, 1)
      this.parentElement = null
      notify(parent, 'child', null)
    }
    querySelectorAll(sel) {
      const out = []
      const walk = (node) => {
        for (const ch of node.children) {
          if (sel.startsWith('.') && ch.className.split(/\s+/).includes(sel.slice(1))) out.push(ch)
          walk(ch)
        }
      }
      walk(this)
      return out
    }
  }

  const documentElement = new FakeElement('html')
  const head = new FakeElement('head')
  const body = new FakeElement('body')
  documentElement.appendChild(head)
  documentElement.appendChild(body)

  const document = {
    documentElement,
    head,
    body,
    hidden: false,
    createElement: (tag) => new FakeElement(tag),
    getElementById: (id) => {
      const find = (node) => {
        if (node.id === id) return node
        for (const ch of node.children) {
          const hit = find(ch)
          if (hit) return hit
        }
        return null
      }
      return find(documentElement)
    },
    querySelectorAll: (sel) => documentElement.querySelectorAll(sel),
    querySelector: (sel) => documentElement.querySelectorAll(sel)[0] ?? null,
    addEventListener: () => {},
    removeEventListener: () => {},
  }

  class FakeMutationObserver {
    constructor(cb) {
      this.cb = cb
      this.active = false
      this.target = null
      this.opts = {}
    }
    observe(target, opts) {
      this.target = target
      this.opts = opts ?? {}
      this.active = true
      if (!observers.includes(this)) observers.push(this)
    }
    disconnect() {
      this.active = false
      const idx = observers.indexOf(this)
      if (idx >= 0) observers.splice(idx, 1)
    }
  }

  const storage = new Map()
  if (initialPrefs) storage.set('dsh-550c-skin:prefs', JSON.stringify(initialPrefs))

  const mounts = { panel: 0, mark: 0, dash: 0 }
  const activeNodes = { panel: 0, mark: 0, dash: 0 }
  const makeStubMount = (kind) => () => {
    mounts[kind] += 1
    activeNodes[kind] += 1
    return () => { activeNodes[kind] -= 1 }
  }

  const windowObj = {
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
    },
    setTimeout: () => 1,
    clearTimeout: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
    CustomEvent: class CustomEvent { constructor(type, init) { this.type = type; this.detail = init?.detail } },
  }

  const sandbox = {
    window: windowObj,
    document,
    MutationObserver: FakeMutationObserver,
    console: { log() {}, warn() {}, error() {} },
    fetch: () => new Promise(() => {}),
    require: (id) => {
      if (id === 'react') return { createElement: () => null, useState: (v) => [typeof v === 'function' ? v() : v, () => {}], useEffect: () => {}, useCallback: (f) => f }
      throw new Error('unexpected require: ' + id)
    },
    exports: {},
    SKIN_CSS: css,
    mountPanel: makeStubMount('panel'),
    mountDialogConsole: makeStubMount('mark'),
    mountDashboard: makeStubMount('dash'),
  }
  sandbox.globalThis = sandbox

  const ctxObj = vm.createContext(sandbox)
  const bundle =
    palettes +
    '\n' +
    crt +
    '\n' +
    pageContract +
    '\n' +
    client +
    '\n;globalThis.__testApi = { PUBLIC_TOKEN_NAMES, SCHEMES, apply: exports.apply };'
  new vm.Script(bundle).runInContext(ctxObj)

  const effects = []
  let activeTheme = { id: 'light', colorScheme: 'light' }
  let preference = 'light'
  const themeListeners = []
  const ctx = {
    theme: {
      register: () => () => {},
      setTheme: (id) => {
        preference = id
        if (id === 'light') activeTheme = { id: 'light', colorScheme: 'light' }
        else if (id === 'dark') activeTheme = { id: 'dark', colorScheme: 'dark' }
        else activeTheme = { id, colorScheme: id === '550c-paper' ? 'light' : 'dark' }
        for (const fn of themeListeners) fn()
      },
      getTheme: () => ({ active: activeTheme, preference }),
    },
    slots: {
      inject: () => () => {},
      register: () => () => {},
    },
    on: (ev, fn) => {
      if (ev === 'theme/change') themeListeners.push(fn)
      return () => {}
    },
    effect: (fn) => {
      const dispose = fn()
      if (typeof dispose === 'function') effects.push(dispose)
    },
  }

  sandbox.__testApi.apply(ctx)
  return {
    document,
    documentElement,
    head,
    body,
    window: windowObj,
    mounts,
    activeNodes,
    PUBLIC_TOKEN_NAMES: Array.from(sandbox.__testApi.PUBLIC_TOKEN_NAMES),
    dispose: () => { for (const fn of effects.reverse()) fn() },
  }
}

test('foreign html[data-dsh-skin] yields completely and restores cleanly without leaking DOM or clobbering dark mode', () => {
  const env = createSkinSandbox({ scheme: 'amber', lightness: '20', dash: 'on', mark: 'on', panel: 'full' })
  try {
    // Initially active on amber.
    assert.equal(env.documentElement.getAttribute('data-550c'), 'amber')
    assert.equal(env.body.hasAttribute('data-ds-dark-theme'), true)
    assert.ok(env.document.getElementById('dsh-550c-skin-style') !== null)
    assert.ok(env.document.getElementById('dsh-550c-skin-ladder') !== null)
    assert.equal(env.body.querySelectorAll('.c-crt').length, 1)
    assert.equal(env.activeNodes.dash, 1)
    assert.equal(env.activeNodes.mark, 1)
    for (const token of env.PUBLIC_TOKEN_NAMES) {
      assert.notEqual(env.documentElement.style.getPropertyValue(token), '', `expected ${token} set while active`)
    }

    // Foreign dark skin takes over (e.g. dsh-skins catppuccin-mocha).
    env.documentElement.setAttribute('data-dsh-skin', 'catppuccin-mocha')
    assert.equal(env.documentElement.getAttribute('data-550c-external'), 'host')
    assert.equal(env.documentElement.getAttribute('data-550c'), null, 'data-550c must be retracted')
    assert.equal(env.document.getElementById('dsh-550c-skin-style'), null, 'skin stylesheet must be removed')
    assert.equal(env.document.getElementById('dsh-550c-skin-ladder'), null, 'ladder stylesheet must be removed')
    assert.equal(env.documentElement.style.keys().length, 0, 'both public and private inline tokens must be retracted')
    assert.equal(env.body.querySelectorAll('.c-crt').length, 0, 'CRT node must be suspended')
    assert.equal(env.body.querySelectorAll('.c-lift').length, 0, 'exposure lift layer must be suspended')
    assert.equal(env.activeNodes.dash, 0, 'rightbar dashboard must be suspended under foreign skin')
    assert.equal(env.activeNodes.mark, 0, 'dialog console must be suspended under foreign skin')
    // Foreign skin owns body[data-ds-dark-theme] — darkGuard must NOT fight it when it toggles light/dark.
    env.body.removeAttribute('data-ds-dark-theme')
    assert.equal(env.body.hasAttribute('data-ds-dark-theme'), false, 'darkGuard must stay released under foreign skin')
    env.body.setAttribute('data-ds-dark-theme', '')
    assert.equal(env.body.hasAttribute('data-ds-dark-theme'), true, 'yielding must not clobber foreign dark skin marker')

    // Foreign skin yields back -> full clean restoration with zero duplicate nodes or styles.
    env.documentElement.removeAttribute('data-dsh-skin')
    assert.equal(env.documentElement.getAttribute('data-550c-external'), null)
    assert.equal(env.documentElement.getAttribute('data-550c'), 'amber')
    assert.ok(env.document.getElementById('dsh-550c-skin-style') !== null)
    assert.ok(env.document.getElementById('dsh-550c-skin-ladder') !== null)
    assert.equal(env.head.children.filter((el) => el.id === 'dsh-550c-skin-style').length, 1)
    assert.equal(env.head.children.filter((el) => el.id === 'dsh-550c-skin-ladder').length, 1)
    assert.equal(env.body.querySelectorAll('.c-crt').length, 1)
    assert.equal(env.activeNodes.dash, 1)
    assert.equal(env.activeNodes.mark, 1)
    for (const token of env.PUBLIC_TOKEN_NAMES) {
      assert.notEqual(env.documentElement.style.getPropertyValue(token), '', `expected ${token} restored`)
    }

    // Self markers (`550c` / `dsh-550c`) must never trigger yield.
    env.documentElement.setAttribute('data-dsh-skin', '550c')
    assert.equal(env.documentElement.getAttribute('data-550c'), 'amber')
    assert.equal(env.documentElement.getAttribute('data-550c-external'), null)
    env.documentElement.setAttribute('data-dsh-skin', 'dsh-550c')
    assert.equal(env.documentElement.getAttribute('data-550c'), 'amber')
  } finally {
    env.dispose()
  }
})

test('body[data-we-wallpaper] suspends full-screen layers while preserving palette tokens, and teardown restores host light mode', () => {
  const env = createSkinSandbox({ scheme: 'green', builtin: 'light' })
  try {
    assert.equal(env.documentElement.getAttribute('data-550c'), 'green')
    assert.equal(env.body.hasAttribute('data-ds-dark-theme'), true)

    // Wallpaper activates -> external="wallpaper", palette and public tokens remain intact.
    env.body.setAttribute('data-we-wallpaper', '1')
    assert.equal(env.documentElement.getAttribute('data-550c-external'), 'wallpaper')
    assert.equal(env.documentElement.getAttribute('data-550c'), 'green')
    assert.equal(env.documentElement.style.getPropertyValue('--dsh-550c-accent'), '#4ad46a')
    assert.equal(env.body.querySelectorAll('.c-crt').length, 1)

    // Wallpaper deactivates -> external attribute clears cleanly without duplicating furniture.
    env.body.removeAttribute('data-we-wallpaper')
    assert.equal(env.documentElement.getAttribute('data-550c-external'), null)
    assert.equal(env.body.querySelectorAll('.c-crt').length, 1)

    // Switching skin off hands dark mode cleanly back to host light preference.
    env.window.__dsh550cSetScheme('off')
    assert.equal(env.documentElement.getAttribute('data-550c'), null)
    assert.equal(env.body.hasAttribute('data-ds-dark-theme'), false, 'light host preference must be restored on skin off')
    assert.equal(env.documentElement.style.colorScheme, 'light')
  } finally {
    env.dispose()
  }
})
