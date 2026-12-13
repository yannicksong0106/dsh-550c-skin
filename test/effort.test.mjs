/**
 * 动态推理档位引擎与 550C / UEG 双端接线验证（对应 dsh-550c-skin#4）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import vm from 'node:vm'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const effortSrc = readFileSync(resolve(root, 'src/effort.js'), 'utf8')
const cssSrc = readFileSync(resolve(root, 'src/skin.css'), 'utf8')
const clientSrc = readFileSync(resolve(root, 'src/client.js'), 'utf8')
const uegSrc = readFileSync(resolve(root, 'src/ueg.js'), 'utf8')

function createMiniDom() {
  class MiniEl {
    constructor(tag) {
      this.tagName = tag.toUpperCase()
      this.className = ''
      this.textContent = ''
      this.title = ''
      this.tabIndex = 0
      this.parentElement = null
      this.children = []
      this.dataset = {}
      this.style = {
        setProperty() {},
        removeProperty() {},
      }
      this._attrs = new Map()
      this._listeners = new Map()
      this.clicked = 0
    }
    get firstChild() { return this.children[0] ?? null }
    get isConnected() {
      let cur = this
      while (cur) {
        if (cur === doc.documentElement) return true
        cur = cur.parentElement
      }
      return false
    }
    setAttribute(k, v) { this._attrs.set(k, String(v)) }
    getAttribute(k) { return this._attrs.has(k) ? this._attrs.get(k) : null }
    hasAttribute(k) { return this._attrs.has(k) }
    removeAttribute(k) { this._attrs.delete(k) }
    appendChild(child) {
      if (child.parentElement) child.remove()
      child.parentElement = this
      this.children.push(child)
      return child
    }
    insertBefore(child, ref) {
      if (child.parentElement) child.remove()
      const idx = ref ? this.children.indexOf(ref) : -1
      child.parentElement = this
      if (idx === -1) this.children.push(child)
      else this.children.splice(idx, 0, child)
      return child
    }
    append(...nodes) {
      for (const n of nodes) this.appendChild(n)
    }
    replaceChildren(...nodes) {
      for (const ch of [...this.children]) ch.remove()
      for (const n of nodes) this.appendChild(n)
    }
    remove() {
      if (!this.parentElement) return
      const idx = this.parentElement.children.indexOf(this)
      if (idx >= 0) this.parentElement.children.splice(idx, 1)
      this.parentElement = null
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, [])
      this._listeners.get(type).push(fn)
    }
    removeEventListener(type, fn) {
      const list = this._listeners.get(type)
      if (!list) return
      const idx = list.indexOf(fn)
      if (idx >= 0) list.splice(idx, 1)
    }
    dispatchEvent(ev) {
      for (const fn of this._listeners.get(ev.type) ?? []) fn(ev)
    }
    click() {
      this.clicked += 1
      this.dispatchEvent({ type: 'click', target: this })
    }
    getBoundingClientRect() { return { left: 0, width: 200, top: 0, height: 22 } }
    matches(singleSel) {
      const s = singleSel.trim()
      if (s.startsWith(':scope > ')) return this.matches(s.slice(9))
      if (s === 'button[aria-haspopup="menu"]') {
        return this.tagName === 'BUTTON' && this.getAttribute('aria-haspopup') === 'menu'
      }
      if (s === 'button') return this.tagName === 'BUTTON'
      if (s === '[role="menuitemradio"]') return this.getAttribute('role') === 'menuitemradio'
      const attrSub = /^\[class\*=['"]([^'"]+)['"]\]$/.exec(s)
      if (attrSub) return this.className.includes(attrSub[1])
      const attrExact = /^\[([a-z0-9-]+)\]$/.exec(s)
      if (attrExact) return this.hasAttribute(attrExact[1])
      if (s.startsWith('.')) return this.className.split(/\s+/).includes(s.slice(1))
      return false
    }
    closest(sel) {
      let cur = this
      while (cur) {
        if (cur.matches(sel)) return cur
        cur = cur.parentElement
      }
      return null
    }
    querySelectorAll(sel) {
      const parts = sel.split(',').map((p) => p.trim())
      const directOnly = parts.length === 1 && parts[0].startsWith(':scope > ')
      const out = []
      const walk = (node) => {
        for (const ch of node.children) {
          if (parts.some((p) => ch.matches(p))) out.push(ch)
          if (!directOnly) walk(ch)
        }
      }
      walk(this)
      return out
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null }
  }

  const documentElement = new MiniEl('html')
  const body = new MiniEl('body')
  documentElement.appendChild(body)
  const doc = {
    documentElement,
    body,
    hidden: false,
    createElement: (tag) => new MiniEl(tag),
    querySelectorAll: (sel) => documentElement.querySelectorAll(sel),
    querySelector: (sel) => documentElement.querySelector(sel),
    addEventListener() {},
    removeEventListener() {},
  }
  return { doc, MiniEl }
}

function loadEffortSandbox(extraSource = '') {
  const { doc, MiniEl } = createMiniDom()
  const win = {
    document: doc,
    localStorage: { getItem: () => null, setItem() {} },
    location: { pathname: '/chat/test', search: '' },
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    setInterval: () => 1,
    clearInterval() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
    matchMedia: () => ({ matches: false }),
    getComputedStyle: () => ({ position: 'static', getPropertyValue: () => '' }),
  }
  const sandbox = {
    window: win,
    document: doc,
    console,
    performance: { now: () => Date.now() },
    MutationObserver: class { observe() {} disconnect() {} },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail } },
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  }
  vm.createContext(sandbox)
  vm.runInContext(
    effortSrc +
      '\n' +
      extraSource +
      `\n;globalThis.__api = {
        DEFAULT_EFFORT_STOPS,
        buildEffortStops,
        effortStopsKey,
        effortHeatLevel,
        effortDetentRadius,
        matchEffortStopIndex,
        attachEffortCatalog,
        setEffortCatalogGroupsForTest,
        resetEffortCatalogState,
        readComposerModelName,
        readComposerEffortLabel,
        resolveComposerEffortStops,
        markEffortCells,
        clearEffortCellMarks,
        driveEffortMenu,
        subscribeEffortCatalog,
        mountUegExperience: typeof mountUegExperience === 'function' ? mountUegExperience : null,
      };`,
    sandbox,
  )
  return { api: sandbox.__api, doc, MiniEl, win }
}

function buildComposer(doc, { modelLabel, ariaLabel, effortText }) {
  const card = doc.createElement('div')
  card.setAttribute('data-composer-card', '')
  const row = doc.createElement('div')
  row.className = 'x12_row'
  const tools = doc.createElement('div')
  tools.className = 'x12_tools'
  const trailing = doc.createElement('div')
  trailing.className = 'x12_trailing'

  const trigger = doc.createElement('button')
  trigger.setAttribute('aria-haspopup', 'menu')
  if (ariaLabel) trigger.setAttribute('aria-label', ariaLabel)
  if (modelLabel !== undefined) {
    const lbl = doc.createElement('span')
    lbl.className = 'wq12_triggerLabel'
    lbl.textContent = modelLabel
    trigger.appendChild(lbl)
  }
  let effEl = null
  if (effortText !== undefined) {
    effEl = doc.createElement('span')
    effEl.className = 'wq12_triggerEffort'
    effEl.textContent = effortText
    trigger.appendChild(effEl)
  }

  trailing.appendChild(trigger)
  row.append(tools, trailing)
  card.appendChild(row)
  doc.body.appendChild(card)
  return { card, row, trailing, trigger, effEl }
}

test('6-stop model builds all six stops with 满载 → 超载 escalating order and non-overlapping radius', () => {
  const { api } = loadEffortSandbox()
  const stops = api.buildEffortStops([
    { id: 'off', name: 'Off' },
    { id: 'low', name: 'Low' },
    { id: 'medium', name: 'Medium' },
    { id: 'high', name: 'High' },
    { id: 'xhigh', name: 'XHigh' },
    { id: 'max', name: 'Max' },
  ])
  assert.deepEqual(Array.from(stops, (s) => s.id), ['off', 'low', 'medium', 'high', 'xhigh', 'max'])
  assert.deepEqual(Array.from(stops, (s) => s.label), ['空载', '轻载', '中载', '重载', '满载', '超载'])
  assert.equal(stops[0].load, 0.06)
  assert.equal(stops[5].load, 0.98)
  const spacing = stops[1].load - stops[0].load
  const radius = api.effortDetentRadius(stops)
  assert.ok(radius > 0.04 && radius < spacing * 0.45, `radius ${radius} must stay well below half spacing ${spacing / 2}`)
  assert.equal(api.effortHeatLevel(stops, 0), 'low')
  assert.equal(api.effortHeatLevel(stops, 2), 'mid')
  assert.equal(api.effortHeatLevel(stops, 4), 'high')
  assert.equal(api.effortHeatLevel(stops, 5), 'max')
})

test('classic 4-stop model preserves 空载 / 轻载 / 重载 / 满载 and 0.095 detent radius', () => {
  const { api } = loadEffortSandbox()
  const stops = api.DEFAULT_EFFORT_STOPS
  assert.deepEqual(Array.from(stops, (s) => s.label), ['空载', '轻载', '重载', '满载'])
  assert.equal(api.effortDetentRadius(stops), 0.095)
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => api.effortHeatLevel(stops, i)),
    ['low', 'mid', 'high', 'max'],
  )
})

test('matching prioritizes catalog effort.name and prevents High from colliding with XHigh / Extra High', () => {
  const { api } = loadEffortSandbox()
  const stops = api.buildEffortStops([
    { id: 'off', name: '关闭' },
    { id: 'minimal', name: '极低' },
    { id: 'low', name: '低' },
    { id: 'medium', name: '平衡模式' },
    { id: 'high', name: 'High' },
    { id: 'xhigh', name: 'Extra High' },
    { id: 'max', name: '最高' },
  ])
  assert.equal(api.matchEffortStopIndex(stops, '极低'), 1)
  assert.equal(api.matchEffortStopIndex(stops, '低'), 2)
  assert.equal(api.matchEffortStopIndex(stops, '平衡模式'), 3)
  assert.equal(api.matchEffortStopIndex(stops, 'High'), 4)
  assert.equal(api.matchEffortStopIndex(stops, 'Extra High'), 5)
  assert.equal(api.matchEffortStopIndex(stops, 'XHigh'), 5)
  assert.equal(api.matchEffortStopIndex(stops, '超高'), 5)
  assert.equal(api.matchEffortStopIndex(stops, '最高'), 6)
})

test('DSH 0.3.0-rc.1 remote.models.catalog() and 0.2.x remote.session.modelCatalog() both resolve dynamic stops', async () => {
  // DSH 0.3.0-rc.1 path
  {
    const { api, doc } = loadEffortSandbox()
    let notified = 0
    api.subscribeEffortCatalog(() => { notified += 1 })
    const detach = api.attachEffortCatalog({
      inject(deps, cb) {
        if (deps.includes('remote.models')) {
          cb({
            remote: {
              models: {
                catalog: async () => ({
                  ok: true,
                  value: {
                    groups: [
                      {
                        id: 'custom',
                        name: 'Custom OpenAI',
                        models: [
                          {
                            id: 'gpt-5-custom',
                            name: 'GPT-5 Custom',
                            reasoning: {
                              defaultEffort: 'medium',
                              efforts: [
                                { id: 'off', name: 'Off' },
                                { id: 'low', name: 'Low' },
                                { id: 'medium', name: 'Medium' },
                                { id: 'high', name: 'High' },
                                { id: 'xhigh', name: 'XHigh' },
                                { id: 'max', name: 'Max' },
                              ],
                            },
                          },
                          { id: 'plain-chat', name: 'Plain Chat' },
                        ],
                      },
                    ],
                  },
                }),
              },
            },
          })
        }
        return () => {}
      },
    })
    await new Promise((r) => setTimeout(r, 10))
    assert.ok(notified >= 1)

    const { card } = buildComposer(doc, {
      modelLabel: 'GPT-5 Custom',
      ariaLabel: '选择模型，当前 GPT-5 Custom，推理等级 Medium',
      effortText: 'Medium',
    })
    const res = api.resolveComposerEffortStops(card)
    assert.equal(res.source, 'catalog')
    assert.equal(res.available, true)
    assert.deepEqual(Array.from(res.stops, (s) => s.id), ['off', 'low', 'medium', 'high', 'xhigh', 'max'])
    assert.equal(api.matchEffortStopIndex(res.stops, 'Medium'), 2)
    assert.equal(api.matchEffortStopIndex(res.stops, 'XHigh'), 4)

    // Non-reasoning model reports unavailable
    card.querySelector('[class*="_triggerLabel"]').textContent = 'Plain Chat'
    const resPlain = api.resolveComposerEffortStops(card)
    assert.equal(resPlain.source, 'catalog')
    assert.equal(resPlain.available, false)
    detach()
  }

  // DSH 0.2.x path + aria-label fallback when _triggerLabel absent + providerDefault prepend
  {
    const { api, doc } = loadEffortSandbox()
    const detach = api.attachEffortCatalog({
      remote: {
        session: {
          modelCatalog: async () => ({
            ok: true,
            value: {
              groups: [
                {
                  id: 'deepseek',
                  name: 'DeepSeek',
                  models: [
                    {
                      id: 'ds-v4',
                      name: 'DeepSeek-V4',
                      reasoning: {
                        efforts: [
                          { id: 'off', name: '关闭' },
                          { id: 'medium', name: '中' },
                          { id: 'max', name: '最高' },
                        ],
                      },
                    },
                  ],
                },
              ],
            },
          }),
        },
      },
    })
    await new Promise((r) => setTimeout(r, 10))
    const { card } = buildComposer(doc, {
      ariaLabel: '选择模型，当前 DeepSeek-V4，推理等级 中',
      effortText: '中',
    })
    assert.equal(api.readComposerModelName(card), 'DeepSeek-V4')
    const res = api.resolveComposerEffortStops(card)
    assert.equal(res.source, 'catalog')
    assert.deepEqual(Array.from(res.stops, (s) => s.id), ['default', 'off', 'medium', 'max'])
    assert.deepEqual(Array.from(res.stops, (s) => s.label), ['默认', '空载', '中载', '满载'])
    detach()
  }
})

test('fallback keeps 4 stops when catalog is unavailable and auto-includes inferred medium/xhigh', () => {
  const { api, doc } = loadEffortSandbox()
  const { card, effEl } = buildComposer(doc, {
    modelLabel: 'Unknown Model',
    effortText: 'High',
  })
  const base = api.resolveComposerEffortStops(card)
  assert.equal(base.source, 'fallback')
  assert.deepEqual(Array.from(base.stops, (s) => s.id), ['off', 'low', 'high', 'max'])

  effEl.textContent = 'Medium'
  const withMed = api.resolveComposerEffortStops(card)
  assert.equal(withMed.source, 'inferred')
  assert.deepEqual(Array.from(withMed.stops, (s) => s.id), ['off', 'low', 'medium', 'high', 'max'])
  assert.equal(api.matchEffortStopIndex(withMed.stops, 'Medium'), 2)
})

test('driveEffortMenu selects medium & xhigh invisibly and cleans up data-550c-driving', async () => {
  const { api, doc } = loadEffortSandbox()
  const { card, trigger, effEl } = buildComposer(doc, {
    modelLabel: 'GPT-5 Custom',
    effortText: 'Low',
  })
  const stops = api.buildEffortStops([
    { id: 'off', name: 'Off' },
    { id: 'low', name: 'Low' },
    { id: 'medium', name: 'Medium' },
    { id: 'high', name: 'High' },
    { id: 'xhigh', name: 'XHigh' },
    { id: 'max', name: 'Max' },
  ])

  let menu = null
  trigger.addEventListener('click', () => {
    if (menu) menu.remove()
    menu = doc.createElement('div')
    menu.className = 'm1_menu'
    const cell = doc.createElement('div')
    cell.className = 'm1_cell'
    const lbl = doc.createElement('span')
    lbl.className = 'm1_cellLabel'
    lbl.textContent = '推理等级'
    cell.appendChild(lbl)
    cell.addEventListener('click', () => {
      menu.replaceChildren()
      for (const s of stops) {
        const opt = doc.createElement('button')
        opt.setAttribute('role', 'menuitemradio')
        opt.className = 'm1_option'
        const nameSpan = doc.createElement('span')
        nameSpan.className = 'm1_modelName'
        nameSpan.textContent = s.name
        opt.appendChild(nameSpan)
        opt.addEventListener('click', () => {
          effEl.textContent = s.name
        })
        menu.appendChild(opt)
      }
    })
    menu.appendChild(cell)
    doc.body.appendChild(menu)
  })
  doc.body.addEventListener('click', () => {
    if (menu) { menu.remove(); menu = null }
  })

  const okMed = await api.driveEffortMenu(stops[2], {
    getHost: () => card,
    getStops: () => stops,
    sleep: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 2))),
  })
  assert.equal(okMed, true)
  assert.equal(effEl.textContent, 'Medium')
  assert.equal(doc.documentElement.hasAttribute('data-550c-driving'), false)

  const okXhigh = await api.driveEffortMenu(stops[4], {
    getHost: () => card,
    getStops: () => stops,
    sleep: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 2))),
  })
  assert.equal(okXhigh, true)
  assert.equal(effEl.textContent, 'XHigh')
  assert.equal(doc.documentElement.hasAttribute('data-550c-driving'), false)
})

test('UEG leaves DSH native composer effort selector untouched without mounting .c-ueg-effort', () => {
  const { api, doc } = loadEffortSandbox(uegSrc)
  const { card, row } = buildComposer(doc, {
    modelLabel: 'GPT-5 Custom',
    effortText: 'XHigh',
  })
  api.setEffortCatalogGroupsForTest([
    {
      id: 'custom',
      name: 'Custom',
      models: [
        {
          id: 'gpt-5-custom',
          name: 'GPT-5 Custom',
          reasoning: {
            defaultEffort: 'medium',
            efforts: [
              { id: 'off', name: 'Off' },
              { id: 'low', name: 'Low' },
              { id: 'medium', name: 'Medium' },
              { id: 'high', name: 'High' },
              { id: 'xhigh', name: 'XHigh' },
              { id: 'max', name: 'Max' },
            ],
          },
        },
      ],
    },
  ])

  const ueg = api.mountUegExperience({
    palette: 'cobalt',
    backdrop: 'off',
    brand: false,
    console: true,
    sidebar: false,
  })
  assert.ok(card.querySelector('.c-ueg-console-head') !== null, 'UEG must mount frameless console header')
  assert.equal(row.querySelector('.c-ueg-effort'), null, 'UEG must not mount a custom effort slider')
  assert.ok(row.querySelector('[class*="_triggerEffort"]') !== null, 'DSH native effort trigger remains intact')

  ueg.stop()
  assert.equal(card.querySelector('.c-ueg-console-head'), null, 'UEG stop() must clean up console header')
})

test('exports.inject stays safe and CSS hides native effort only while 550C mark is active', () => {
  assert.match(clientSrc, /exports\.inject\s*=\s*\['theme',\s*'slots'\]/)
  const cssClean = cssSrc.replace(/\/\*[\s\S]*?\*\//g, '')
  assert.match(cssClean, /html\[data-550c\]:not\(\[data-ueg-skin='on'\]\)\[data-550c-mark='on'\]\s+\[class\*='_triggerEffort'\]/)
  assert.equal(/html\[data-550c\]\[data-ueg-skin='on'\][^\n]*_triggerEffort/.test(cssClean), false, 'UEG must never hide native _triggerEffort')
  assert.equal(/html\[data-550c\]\s+\[class\*='_triggerEffort'\]/.test(cssClean), false, 'must not globally hide _triggerEffort')
  assert.equal(
    /[A-Za-z0-9]{5,}_(?:triggerEffort|triggerLabel|cell|cellLabel|menu|option|modelName|row|trailing)/.test(effortSrc),
    false,
    'src/effort.js must never contain CSS-module hashes',
  )
})

test('built lib/client.js activates cleanly inside real Cordis v4 with or without remote services', async (t) => {
  const cordisPath = join(
    process.env.DSH_HOME || join(homedir(), '.dsh'),
    'profiles',
    'node_modules',
    '@deepseek-ai',
    'cordis',
    'lib',
    'index.js',
  )
  if (!existsSync(cordisPath)) {
    t.skip('local @deepseek-ai/cordis not installed')
    return
  }
  const cordis = await import(pathToFileURL(cordisPath).href)
  const bundle = readFileSync(resolve(root, 'lib/client.js'), 'utf8')

  for (const mode of ['no-remote', 'remote-session', 'remote-models']) {
    let registered = null
    const { doc } = createMiniDom()
    const head = doc.createElement('head')
    doc.documentElement.appendChild(head)
    doc.head = head
    doc.getElementById = () => null
    const store = new Map([
      ['dsh-550c-skin:prefs', JSON.stringify({ scheme: 'ueg', uegPalette: 'arctic', uegConsole: 'on' })],
    ])
    const win = {
      __ModuleLoader__: { load(entry) { registered = entry } },
      document: doc,
      localStorage: {
        getItem: (k) => store.get(k) ?? null,
        setItem: (k, v) => store.set(k, v),
        removeItem: (k) => store.delete(k),
      },
      location: { pathname: '/', search: '' },
      setTimeout: () => 1,
      clearTimeout() {},
      setInterval: () => 1,
      clearInterval() {},
      requestAnimationFrame: () => 1,
      cancelAnimationFrame() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {},
      matchMedia: () => ({ matches: false }),
      getComputedStyle: () => ({ position: 'static', getPropertyValue: () => '' }),
    }
    const sandbox = {
      window: win,
      document: doc,
      console,
      performance: { now: () => 0 },
      MutationObserver: class { observe() {} disconnect() {} },
      ResizeObserver: class { observe() {} disconnect() {} },
      CustomEvent: class {},
      fetch: () => Promise.resolve({ ok: false }),
    }
    sandbox.globalThis = sandbox
    vm.createContext(sandbox)
    vm.runInContext(bundle, sandbox)
    const exp = registered.factory((id) => {
      if (id === 'react') {
        return {
          createElement: () => ({}),
          useState: (v) => [typeof v === 'function' ? v() : v, () => {}],
          useEffect() {},
        }
      }
      throw new Error('unexpected require: ' + id)
    })

    const rootCtx = new cordis.Context()
    rootCtx.provide('theme', {
      register: () => () => {},
      setTheme() {},
      getTheme: () => ({ active: { colorScheme: 'light' }, preference: 'light' }),
    })
    let registeredRows = 0
    rootCtx.provide('slots', {
      inject: (_name, fn) => {
        registeredRows += 1
        return fn()
      },
      register: () => () => {},
    })
    let catalogCalls = 0
    if (mode === 'remote-session') {
      rootCtx.provide('remote', {})
      rootCtx.provide('remote.session', {
        modelCatalog: async () => {
          catalogCalls += 1
          return { ok: true, value: { groups: [] } }
        },
      })
    } else if (mode === 'remote-models') {
      rootCtx.provide('remote', {})
      rootCtx.provide('remote.models', {
        catalog: async () => {
          catalogCalls += 1
          return { ok: true, value: { groups: [] } }
        },
      })
    }

    const errors = []
    rootCtx.on('internal/error', (err) => errors.push(err))
    const fiber = rootCtx.plugin(exp)
    await new Promise((r) => setTimeout(r, 60))
    assert.deepEqual(errors, [], `Cordis errors in mode ${mode}`)
    assert.equal(fiber.state, 2, `skin fiber must be ACTIVE (2) in mode ${mode}, got ${fiber.state}`)
    assert.ok(registeredRows >= 10, `skin settings rows must register in mode ${mode}`)
    assert.equal(doc.documentElement.getAttribute('data-ueg-skin'), 'on', `UEG skin must activate in mode ${mode}`)
    if (mode !== 'no-remote') {
      assert.equal(catalogCalls, 1, `catalog RPC must be called once in mode ${mode}`)
    }
    await fiber.dispose()
  }
})
